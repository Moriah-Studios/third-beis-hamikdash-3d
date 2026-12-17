// SPDX-License-Identifier: GPL-3.0-or-later
// Lightweight zero-dependency right-to-left text helper for UnityEngine.UI.Text, which
// always lays characters out left to right.
//
// Order matters: a paragraph is broken into lines in LOGICAL order first, and only then is
// each line put into visual order. Reversing a whole paragraph and letting Text wrap it
// afterwards makes the lines read from the bottom up.

using System;
using System.Collections.Generic;
using System.Globalization;
using System.Text;

namespace ThirdBeisHaMikdash.EnginePack
{
    public static class HebrewRtlHelper
    {
        private enum Kind { Neutral, Rtl, Latin, Number }

        public static bool ContainsHebrew(string text)
        {
            if (string.IsNullOrEmpty(text)) return false;
            foreach (char c in text)
            {
                if (IsHebrew(c)) return true;
            }
            return false;
        }

        /// <summary>
        /// Converts logical text into visual order, one existing line at a time. Use this for text
        /// that fits on its line. Text that may wrap needs one of the <c>FormatWrapped</c> overloads.
        /// Lines without any Hebrew are returned unchanged: they already read correctly.
        /// </summary>
        public static string Format(string logicalText, bool forceRtl = false)
        {
            if (string.IsNullOrEmpty(logicalText)) return string.Empty;
            if (!forceRtl && !ContainsHebrew(logicalText)) return logicalText;
            return FormatLines(logicalText.Split('\n'), forceRtl || StartsRtl(logicalText));
        }

        /// <summary>Wraps at a character count, then puts each line into visual order.</summary>
        public static string FormatWrapped(string logicalText, int maxCharsPerLine, bool forceRtl = false)
        {
            return FormatWrapped(logicalText, maxCharsPerLine, s => s.Length, forceRtl);
        }

        /// <summary>
        /// Wraps at a measured width, then puts each line into visual order, so that several lines
        /// of Hebrew read from top to bottom. <paramref name="measure"/> returns the width of a string.
        /// </summary>
        public static string FormatWrapped(string logicalText, float maxWidth, Func<string, float> measure, bool forceRtl = false)
        {
            if (string.IsNullOrEmpty(logicalText)) return string.Empty;
            if (!forceRtl && !ContainsHebrew(logicalText)) return logicalText;
            return FormatLines(WrapLogical(logicalText, maxWidth, measure), forceRtl || StartsRtl(logicalText));
        }

        /// <summary>Breaks text into lines at spaces, in logical order. A word wider than a line is split.</summary>
        public static List<string> WrapLogical(string text, float maxWidth, Func<string, float> measure)
        {
            var lines = new List<string>();
            // Measured between two letters: some text generators give a lone space no width.
            float space = Math.Max(0f, measure("א א") - measure("אא"));

            foreach (string paragraph in (text ?? string.Empty).Split('\n'))
            {
                var line = new StringBuilder();
                float width = 0f;
                foreach (string token in paragraph.TrimEnd('\r').Split(' '))
                {
                    string word = token;
                    float wordWidth = word.Length == 0 ? 0f : measure(word);
                    if (line.Length > 0 && width + space + wordWidth > maxWidth)
                    {
                        lines.Add(line.ToString());
                        line.Clear();
                        width = 0f;
                    }
                    while (line.Length == 0 && word.Length > 1 && wordWidth > maxWidth)
                    {
                        int take = 1;
                        while (take < word.Length - 1 && measure(word.Substring(0, take + 1)) <= maxWidth) take++;
                        while (take < word.Length - 1 && IsMark(word[take])) take++;
                        lines.Add(word.Substring(0, take));
                        word = word.Substring(take);
                        wordWidth = measure(word);
                    }
                    if (line.Length > 0)
                    {
                        line.Append(' ');
                        width += space;
                    }
                    line.Append(word);
                    width += wordWidth;
                }
                lines.Add(line.ToString());
            }
            return lines;
        }

        /// <summary>The first letter sets the direction of a text, as in the Unicode bidirectional algorithm.</summary>
        private static bool StartsRtl(string text)
        {
            foreach (char c in text)
            {
                if (IsHebrew(c)) return true;
                if (char.IsLetter(c)) return false;
            }
            return true;
        }

        private static string FormatLines(IList<string> logicalLines, bool rtl)
        {
            var output = new StringBuilder();
            for (int i = 0; i < logicalLines.Count; i++)
            {
                if (i > 0) output.Append('\n');
                string line = logicalLines[i].TrimEnd('\r');
                if (rtl) AppendVisualLine(output, line);
                else AppendQuotedHebrew(output, line);
            }
            return output.ToString();
        }

        /// <summary>An English line that quotes Hebrew: only the Hebrew phrases change order.</summary>
        private static void AppendQuotedHebrew(StringBuilder output, string line)
        {
            for (int i = 0; i < line.Length;)
            {
                if (!IsHebrew(line[i]))
                {
                    output.Append(line[i++]);
                    continue;
                }
                int end = i + 1;
                for (int k = end; k < line.Length && (IsHebrew(line[k]) || !char.IsLetter(line[k])); k++)
                {
                    if (IsHebrew(line[k])) end = k + 1;
                }
                AppendVisualLine(output, line.Substring(i, end - i));
                i = end;
            }
        }

        private static void AppendVisualLine(StringBuilder output, string line)
        {
            // A line with no Hebrew already reads correctly ("Focus Camera.", "42:15").
            if (!ContainsHebrew(line))
            {
                output.Append(line);
                return;
            }

            bool[] ltr = ResolveLeftToRight(line);
            for (int end = line.Length; end > 0;)
            {
                int start = end - 1;
                if (ltr[start])
                {
                    while (start > 0 && ltr[start - 1]) start--;
                    output.Append(line, start, end - start);
                }
                else
                {
                    // Vowel points stay after the letter they belong to.
                    while (start > 0 && IsMark(line[start]) && !ltr[start - 1]) start--;
                    output.Append(MirrorPairedChar(line[start]));
                    output.Append(line, start + 1, end - start - 1);
                }
                end = start;
            }
        }

        /// <summary>Marks the characters that keep left-to-right order inside a right-to-left line.</summary>
        private static bool[] ResolveLeftToRight(string line)
        {
            int n = line.Length;
            var kinds = new Kind[n];
            for (int i = 0; i < n; i++) kinds[i] = Classify(line, i, i > 0 ? kinds[i - 1] : Kind.Neutral);

            // Neutral characters between two left-to-right characters join them when they belong to
            // one expression: "1/4", "42:15–20", "2.5 × 1.5", "Har HaBayis (500)".
            for (int i = 0; i < n;)
            {
                if (kinds[i] != Kind.Neutral) { i++; continue; }
                int end = i;
                while (end < n && kinds[end] == Kind.Neutral) end++;
                if (i > 0 && end < n && Joins(line, i, end, kinds[i - 1], kinds[end]))
                {
                    for (int k = i; k < end; k++) kinds[k] = Kind.Latin;
                }
                i = end;
            }

            var ltr = new bool[n];
            for (int i = 0; i < n; i++) ltr[i] = kinds[i] == Kind.Latin || kinds[i] == Kind.Number;
            return ltr;
        }

        private static Kind Classify(string line, int i, Kind previous)
        {
            char c = line[i];
            if (IsMark(c)) return previous;
            if (IsHebrew(c)) return Kind.Rtl;
            if (char.IsNumber(c)) return Kind.Number;
            if (char.IsLetter(c)) return Kind.Latin;
            if ((c == '%' || c == '°') && previous == Kind.Number) return Kind.Number;
            if (c == '−' && i + 1 < line.Length && char.IsDigit(line[i + 1])) return Kind.Number;
            return Kind.Neutral;
        }

        private static bool Joins(string line, int start, int end, Kind before, Kind after)
        {
            if (before == Kind.Rtl || after == Kind.Rtl) return false;
            if (before == Kind.Latin && after == Kind.Latin) return true;

            string gap = line.Substring(start, end - start);
            if (before != after) return gap.Trim().Length == 0 || gap == "-" || gap == "." || gap == " (";
            if (gap == "," || gap == "'") return true; // 126,000
            string op = gap.Trim();
            return op.Length == 1 && "/.:-–−×*+".IndexOf(op[0]) >= 0;
        }

        private static bool IsHebrew(char c)
        {
            return (c >= '֐' && c <= '׿') || (c >= 'יִ' && c <= 'ﭏ');
        }

        private static bool IsMark(char c)
        {
            return char.GetUnicodeCategory(c) == UnicodeCategory.NonSpacingMark;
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
                '‹' => '›',
                '›' => '‹',
                '«' => '»',
                '»' => '«',
                _ => c
            };
        }
    }
}
