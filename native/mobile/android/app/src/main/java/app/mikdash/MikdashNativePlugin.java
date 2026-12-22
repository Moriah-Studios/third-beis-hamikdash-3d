package app.mikdash;

import android.app.Activity;
import android.content.ClipData;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.media.AudioAttributes;
import android.net.Uri;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.ParcelFileDescriptor;
import android.print.PageRange;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.util.Base64;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Logger;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.Key;
import java.security.KeyStore;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Consumer;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/**
 * What the page needs from Android and a WebView does not have: a reading voice, a safe place for the sign-in token,
 * handing a file to another app, and printing. The JavaScript side is src/platform/capacitor.ts.
 *
 * Capacitor calls the methods of all plugins one after another on one background thread. The speech engine is only
 * touched there too, except for its own callbacks and the end of the app.
 */
@CapacitorPlugin(name = "MikdashNative")
public class MikdashNativePlugin extends Plugin {

    // ---- Speech -----------------------------------------------------------------------------------------------------

    /** The six languages of the page, each with the voices to try in order. */
    private static final String[][] VOICE_TAGS = {
        { "en", "en-US", "en-GB", "en" },
        { "he", "he-IL", "he" },
        { "yi", "yi" },
        { "fr", "fr-FR", "fr-CA", "fr" },
        { "ru", "ru-RU", "ru" },
        { "es", "es-ES", "es-US", "es-MX", "es" }
    };

    private volatile TextToSpeech speech;
    private boolean speechReady;
    /** Work that waits for the engine to start. It gets null when there is no engine. */
    private final List<Consumer<TextToSpeech>> waitingForSpeech = new ArrayList<>();
    /** Text that is being read, by utterance id. */
    private final Map<String, PluginCall> speaking = new ConcurrentHashMap<>();
    /** Changes with every new text and every stop, so that text that still waits for the engine is not read late. */
    private int speechTurn;

    private void withSpeech(Consumer<TextToSpeech> work) {
        if (speech != null && speechReady) {
            work.accept(speech);
            return;
        }
        waitingForSpeech.add(work);
        if (speech != null) return;
        // The answer can arrive before the constructor returns. execute() puts it after this method.
        speech = new TextToSpeech(getContext().getApplicationContext(), (status) -> bridge.execute(() -> onSpeechStarted(status)));
    }

    private void onSpeechStarted(int status) {
        TextToSpeech engine = speech;
        if (engine != null && status == TextToSpeech.SUCCESS) {
            engine.setAudioAttributes(
                new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                    .build()
            );
            engine.setOnUtteranceProgressListener(
                new UtteranceProgressListener() {
                    @Override
                    public void onStart(String id) {}

                    @Override
                    public void onDone(String id) {
                        endSpeech(id, "done");
                    }

                    @Override
                    @Deprecated
                    public void onError(String id) {
                        endSpeech(id, "failed");
                    }

                    @Override
                    public void onError(String id, int errorCode) {
                        endSpeech(id, "failed");
                    }

                    @Override
                    public void onStop(String id, boolean interrupted) {
                        endSpeech(id, "stopped");
                    }
                }
            );
            speechReady = true;
        } else {
            // The next call tries again: the user may install a voice in the meantime.
            if (engine != null) engine.shutdown();
            speech = null;
            engine = null;
        }
        List<Consumer<TextToSpeech>> waiting = new ArrayList<>(waitingForSpeech);
        waitingForSpeech.clear();
        for (Consumer<TextToSpeech> work : waiting) work.accept(engine);
    }

    private void endSpeech(String id, String outcome) {
        PluginCall call = speaking.remove(id);
        if (call != null) resolveSpeech(call, outcome);
    }

    private static void resolveSpeech(PluginCall call, String outcome) {
        JSObject result = new JSObject();
        result.put("outcome", outcome);
        call.resolve(result);
    }

    /** The first voice of the device for one of the six languages, or null. */
    private static Locale localeFor(TextToSpeech engine, String lang) {
        for (String[] tags : VOICE_TAGS) {
            if (!tags[0].equals(lang)) continue;
            for (int i = 1; i < tags.length; i++) {
                Locale locale = Locale.forLanguageTag(tags[i]);
                if (engine.isLanguageAvailable(locale) >= TextToSpeech.LANG_AVAILABLE) return locale;
            }
        }
        return null;
    }

    /** `{ available, languages }`: the languages of the page that this device can read aloud. */
    @PluginMethod
    public void isAvailable(PluginCall call) {
        withSpeech((engine) -> {
            JSArray languages = new JSArray();
            if (engine != null) {
                for (String[] tags : VOICE_TAGS) if (localeFor(engine, tags[0]) != null) languages.put(tags[0]);
            }
            JSObject result = new JSObject();
            result.put("available", languages.length() > 0);
            result.put("languages", languages);
            call.resolve(result);
        });
    }

    /** Reads `text` and answers when it ends: `{ outcome: 'done' | 'stopped' | 'unavailable' | 'failed' }`. */
    @PluginMethod
    public void speak(PluginCall call) {
        String text = call.getString("text", "");
        String lang = call.getString("lang", "en");
        Float rate = call.getFloat("rate", 1f);
        int turn = ++speechTurn;
        withSpeech((engine) -> {
            if (turn != speechTurn) {
                resolveSpeech(call, "stopped");
                return;
            }
            Locale locale = engine == null ? null : localeFor(engine, lang);
            if (locale == null) {
                resolveSpeech(call, "unavailable");
                return;
            }
            engine.setLanguage(locale);
            engine.setSpeechRate(rate == null ? 1f : rate);
            String id = UUID.randomUUID().toString();
            List<String> earlier = new ArrayList<>(speaking.keySet());
            speaking.put(id, call);
            if (engine.speak(text, TextToSpeech.QUEUE_FLUSH, null, id) != TextToSpeech.SUCCESS) endSpeech(id, "failed");
            // Flushing the queue ends the earlier text. Not every engine reports that.
            for (String old : earlier) endSpeech(old, "stopped");
        });
    }

    @PluginMethod
    public void stop(PluginCall call) {
        speechTurn++;
        TextToSpeech engine = speech;
        if (engine != null && speechReady) engine.stop();
        for (String id : new ArrayList<>(speaking.keySet())) endSpeech(id, "stopped");
        call.resolve();
    }

    @Override
    protected void handleOnDestroy() {
        TextToSpeech engine = speech;
        speech = null;
        if (engine != null) engine.shutdown();
        super.handleOnDestroy();
    }

    // ---- Secure store -----------------------------------------------------------------------------------------------

    private static final String KEY_STORE = "AndroidKeyStore";
    private static final String KEY_ALIAS = "mikdash_secure_v1";
    private static final String SECURE_PREFS = "mikdash_secure";
    private static final String CIPHER = "AES/GCM/NoPadding";
    private static final int GCM_TAG_BITS = 128;
    private static final int GCM_IV_BYTES = 12;

    /** The key never leaves the key store of the phone. The preferences hold encrypted values only. */
    private static SecretKey secureKey() throws GeneralSecurityException, IOException {
        KeyStore store = KeyStore.getInstance(KEY_STORE);
        store.load(null);
        Key key = store.getKey(KEY_ALIAS, null);
        if (key instanceof SecretKey) return (SecretKey) key;
        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, KEY_STORE);
        generator.init(
            new KeyGenParameterSpec.Builder(KEY_ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .build()
        );
        return generator.generateKey();
    }

    private static String encrypt(String name, String value) throws GeneralSecurityException, IOException {
        Cipher cipher = Cipher.getInstance(CIPHER);
        cipher.init(Cipher.ENCRYPT_MODE, secureKey());
        // Ties the value to its name, so that one entry cannot be put in the place of another.
        cipher.updateAAD(name.getBytes(StandardCharsets.UTF_8));
        byte[] body = cipher.doFinal(value.getBytes(StandardCharsets.UTF_8));
        byte[] iv = cipher.getIV();
        if (iv.length != GCM_IV_BYTES) throw new GeneralSecurityException("Unexpected IV length");
        byte[] stored = Arrays.copyOf(iv, iv.length + body.length);
        System.arraycopy(body, 0, stored, iv.length, body.length);
        return Base64.encodeToString(stored, Base64.NO_WRAP);
    }

    private static String decrypt(String name, String stored) throws GeneralSecurityException, IOException {
        byte[] bytes = Base64.decode(stored, Base64.NO_WRAP);
        if (bytes.length <= GCM_IV_BYTES) throw new GeneralSecurityException("The stored value is too short");
        Cipher cipher = Cipher.getInstance(CIPHER);
        cipher.init(Cipher.DECRYPT_MODE, secureKey(), new GCMParameterSpec(GCM_TAG_BITS, bytes, 0, GCM_IV_BYTES));
        cipher.updateAAD(name.getBytes(StandardCharsets.UTF_8));
        return new String(cipher.doFinal(bytes, GCM_IV_BYTES, bytes.length - GCM_IV_BYTES), StandardCharsets.UTF_8);
    }

    private SharedPreferences securePrefs() {
        return getContext().getSharedPreferences(SECURE_PREFS, Context.MODE_PRIVATE);
    }

    @PluginMethod
    public void getSecureItem(PluginCall call) {
        String key = call.getString("key", "");
        String value = null;
        String stored = securePrefs().getString(key, null);
        if (stored != null) {
            try {
                value = decrypt(key, stored);
            } catch (GeneralSecurityException | IOException | RuntimeException error) {
                // The key is gone, for example after the data was moved to a new phone. The user signs in again.
                Logger.warn("MikdashNative", "A stored value could not be read and was removed: " + error.getClass().getSimpleName());
                securePrefs().edit().remove(key).commit();
            }
        }
        JSObject result = new JSObject();
        result.put("value", value == null ? JSObject.NULL : value);
        call.resolve(result);
    }

    @PluginMethod
    public void setSecureItem(PluginCall call) {
        String key = call.getString("key", "");
        String value = call.getString("value");
        if (key == null || key.isEmpty() || value == null) {
            call.reject("key and value are required");
            return;
        }
        try {
            if (!securePrefs().edit().putString(key, encrypt(key, value)).commit()) {
                call.reject("The value was not written");
                return;
            }
            call.resolve();
        } catch (GeneralSecurityException | IOException | RuntimeException error) {
            // An older value would sign in the wrong account at the next start.
            securePrefs().edit().remove(key).commit();
            call.reject("The value could not be encrypted", error.getClass().getSimpleName());
        }
    }

    @PluginMethod
    public void removeSecureItem(PluginCall call) {
        if (securePrefs().edit().remove(call.getString("key", "")).commit()) call.resolve();
        else call.reject("The value was not removed");
    }

    // ---- Files ------------------------------------------------------------------------------------------------------

    private static final long OLD_EXPORT_MS = 60 * 60 * 1000L;

    /** A file in the one folder that other apps may read from, and only after the user picked such an app. */
    private File exportFile(String name) throws IOException {
        String safe = name == null ? "" : name.replaceAll("[^A-Za-z0-9._-]", "_").replaceAll("^\\.+", "");
        if (safe.isEmpty()) throw new IOException("The file has no name");
        File folder = new File(getContext().getCacheDir(), "exports");
        if (!folder.isDirectory() && !folder.mkdirs()) throw new IOException("The folder could not be made");
        return new File(folder, safe);
    }

    /** Writes one piece of a file: `{ name, data: base64, append }`. */
    @PluginMethod
    public void writeFile(PluginCall call) {
        boolean append = Boolean.TRUE.equals(call.getBoolean("append", false));
        try {
            File file = exportFile(call.getString("name"));
            if (!append) {
                File[] files = file.getParentFile().listFiles();
                long limit = System.currentTimeMillis() - OLD_EXPORT_MS;
                if (files != null) for (File old : files) if (old.lastModified() < limit) old.delete();
            }
            try (FileOutputStream out = new FileOutputStream(file, append)) {
                out.write(Base64.decode(call.getString("data", ""), Base64.DEFAULT));
            }
            call.resolve();
        } catch (IOException | IllegalArgumentException error) {
            call.reject("The file could not be written", error);
        }
    }

    /** Offers a written file to the other apps of the phone, such as Drive, Files, mail or chat. */
    @PluginMethod
    public void saveOrShareFile(PluginCall call) {
        try {
            File file = exportFile(call.getString("name"));
            if (!file.isFile()) throw new IOException("The file does not exist");
            Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", file);
            Intent send = new Intent(Intent.ACTION_SEND)
                .setType(call.getString("mimeType", "application/octet-stream"))
                .putExtra(Intent.EXTRA_STREAM, uri)
                .putExtra(Intent.EXTRA_SUBJECT, file.getName())
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            // The chooser passes the right to read on to the app that the user picks.
            send.setClipData(ClipData.newRawUri(file.getName(), uri));
            getActivity().startActivity(Intent.createChooser(send, file.getName()));
            call.resolve();
        } catch (IOException | RuntimeException error) {
            call.reject("The file could not be shared", new Exception(error));
        }
    }

    // ---- Printing ---------------------------------------------------------------------------------------------------

    /** Android collects a WebView that nothing refers to, also while it is being printed. */
    private WebView printView;

    /** Prints `html` as a document of its own, or the page as it is: `{ title, html? }`. Answers when the print window closes. */
    @PluginMethod
    public void print(PluginCall call) {
        String title = call.getString("title", "Beis HaMikdash 3D");
        String html = call.getString("html");
        Activity activity = getActivity();
        activity.runOnUiThread(() -> {
            if (html == null) {
                openPrintWindow(activity, bridge.getWebView(), title, call, () -> {});
                return;
            }
            WebView view = new WebView(activity);
            printView = view;
            view.setWebViewClient(
                new WebViewClient() {
                    private boolean started;

                    @Override
                    public void onPageFinished(WebView page, String url) {
                        if (started) return;
                        started = true;
                        openPrintWindow(activity, page, title, call, () -> {
                            if (printView == page) printView = null;
                            page.destroy();
                        });
                    }
                }
            );
            view.loadDataWithBaseURL(null, html, "text/html", "UTF-8", null);
        });
    }

    private static void openPrintWindow(Activity activity, WebView view, String title, PluginCall call, Runnable after) {
        PrintManager manager = (PrintManager) activity.getSystemService(Context.PRINT_SERVICE);
        if (manager == null) {
            after.run();
            call.reject("This device cannot print");
            return;
        }
        PrintDocumentAdapter pages = view.createPrintDocumentAdapter(title);
        PrintDocumentAdapter adapter = new PrintDocumentAdapter() {
            @Override
            public void onStart() {
                pages.onStart();
            }

            @Override
            public void onLayout(PrintAttributes from, PrintAttributes to, CancellationSignal cancel, LayoutResultCallback callback, Bundle extras) {
                pages.onLayout(from, to, cancel, callback, extras);
            }

            @Override
            public void onWrite(PageRange[] range, ParcelFileDescriptor target, CancellationSignal cancel, WriteResultCallback callback) {
                pages.onWrite(range, target, cancel, callback);
            }

            @Override
            public void onFinish() {
                pages.onFinish();
                after.run();
                call.resolve();
            }
        };
        try {
            manager.print(title, adapter, new PrintAttributes.Builder().build());
        } catch (RuntimeException error) {
            after.run();
            call.reject("The print window did not open", error);
        }
    }
}
