// SPDX-License-Identifier: GPL-3.0-or-later
// Lightweight zero-dependency Unicode BiDi visual-order helper for displaying
// Hebrew RTL strings cleanly in UnityEngine.UI.Text (preserving LTR numeric
// ratios such as "1/4" or "2.5 x 1.5" and mirroring paired punctuation).

using System.Collections.Generic;
using System.Text;

namespace ThirdBeisHaMikdash.EnginePack
{
    public static class HebrewRtlHelper
    {
        public static bool ContainsHebrew(string text)
        {
            if (string.IsNullOrEmpty(text)) return false;
            for (int i = 0; i < text.Length; i++)
            {
                char c = text[i];
                if (c >= '\u0590' && c <= '\u05FF') return true;
            }
            return false;
        }

        /// <summary>
        /// Converts logical Hebrew UTF-16 text into visual order for UnityEngine.UI.Text
        /// (which lays out characters left-to-right). Preserves multi-line breaks and keeps
        /// numeric/ratio runs (e.g. "1/4", "40-48", "0.48") reading left-to-right.
        /// </summary>
        public static string Format(string logicalText, bool forceRtl = false)
        {
            if (string.IsNullOrEmpty(logicalText)) return string.Empty;
            if (!forceRtl && !ContainsHebrew(logicalText)) return logicalText;

            string[] lines = logicalText.Split('\n');
            var output = new StringBuilder(logicalText.Length);
            for (int l = 0; l < lines.Length; l++)
            {
                if (l > 0) output.Append('\n');
                output.Append(ReorderLineRtl(lines[l].TrimEnd('\r')));
            }
            return output.ToString();
        }

        private static string ReorderLineRtl(string line)
        {
            if (string.IsNullOrEmpty(line)) return string.Empty;

            // Split into logical runs: LTR runs (digits, Latin, ratio punctuation between digits)
            // vs RTL runs (Hebrew, spaces, general punctuation).
            var runs = new List<(string text, bool isLtr)>();
            var current = new StringBuilder();
            bool currentIsLtr = false;
            bool hasCurrent = false;

            for (int i = 0; i < line.Length; i++)
            {
                char c = line[i];
                bool charIsLtr = IsStrongLtrOrDigit(c, line, i);

                if (!hasCurrent)
                {
                    currentIsLtr = charIsLtr;
                    hasCurrent = true;
                }
                else if (charIsLtr != currentIsLtr)
                {
                    runs.Add((current.ToString(), currentIsLtr));
                    current.Clear();
                    currentIsLtr = charIsLtr;
                }

                current.Append(c);
            }

            if (current.Length > 0)
            {
                runs.Add((current.ToString(), currentIsLtr));
            }

            // Emit runs in visual RTL order (last logical run appears leftmost).
            var visual = new StringBuilder(line.Length);
            for (int r = runs.Count - 1; r >= 0; r--)
            {
                (string seg, bool isLtr) = runs[r];
                if (isLtr)
                {
                    visual.Append(seg);
                }
                else
                {
                    for (int i = seg.Length - 1; i >= 0; i--)
                    {
                        visual.Append(MirrorPairedChar(seg[i]));
                    }
                }
            }
            return visual.ToString();
        }

        private static bool IsStrongLtrOrDigit(char c, string line, int index)
        {
            if ((c >= '0' && c <= '9') || (c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z'))
            {
                return true;
            }

            // Keep ratio, decimal, range, and multi-axis dimension expressions (e.g. 1/4, 2.5 x 1.5 x 1.5) LTR
            if (c == '/' || c == '.' || c == ':' || c == '-' || c == '\u2013' || c == '%' || c == '\u00D7' || c == '*')
            {
                bool prevNum = HasAdjacentDigit(line, index, -1);
                bool nextNum = HasAdjacentDigit(line, index, 1);
                if (c == '%') return prevNum;
                return prevNum && nextNum;
            }

            // Keep spaces that bridge numeric dimension tokens (e.g. "2.5 × 1.5") inside the same LTR run
            if (c == ' ')
            {
                bool prevIsNumOrOp = index > 0 && IsNumericOrDimOp(line[index - 1]);
                bool nextIsNumOrOp = index + 1 < line.Length && IsNumericOrDimOp(line[index + 1]);
                if (prevIsNumOrOp && nextIsNumOrOp)
                {
                    return HasAdjacentDigit(line, index, -1) && HasAdjacentDigit(line, index, 1);
                }
            }

            return false;
        }

        private static bool IsNumericOrDimOp(char c)
        {
            return (c >= '0' && c <= '9') || c == '\u00D7' || c == '*' || c == '/' || c == '-' || c == '\u2013' || c == '.';
        }

        private static bool HasAdjacentDigit(string line, int index, int step)
        {
            int i = index + step;
            while (i >= 0 && i < line.Length && (line[i] == ' ' || line[i] == '\u00D7' || line[i] == '*'))
            {
                i += step;
            }
            return i >= 0 && i < line.Length && line[i] >= '0' && line[i] <= '9';
        }

        private static char MirrorPairedChar(char c)
        {
            return c switch
            {
                '(' => ')',
                ')' => '(',
                '[' => ']',
                ']' => '[',
                '{' => '}',
                '}' => '{',
                '<' => '>',
                '>' => '<',
                _ => c
            };
        }
    }
}
