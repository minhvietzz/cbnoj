"""Plain-language hints (English msgids; the Vietnamese texts live in locale/vi) for the most common compile
errors, shown under the compiler output.

The compiler message stays exactly as it is; the hints only help beginners read it. Every hint is a guess about
the usual cause, so they are worded as suggestions.
"""
import re

from django.utils.translation import gettext

__all__ = ['compile_hints']

MAX_HINTS = 4

# (regular expression on the normalised message, hint msgid). Order matters: the first matches are shown first.
RULES = [
    ('(bits/stdc\\+\\+\\.h|iostream|vector|string|algorithm|cmath)[\\"\']?: No such file or directory',
     'This error is usually caused by picking the wrong language: C++ code submitted as C. Choose C++17 (or C++20) in the language box when submitting.'),  # noqa: E501
    ("undefined reference to [`']?main",
     'The program has no main() function, or main is written wrongly (it must be int main()).'),
    ('[\'\\"]?(cin|cout|endl|cerr)[\'\\"]? (was not declared|does not name a type)',
     'Missing #include <iostream> or the line using namespace std; (or write std::cin, std::cout).'),
    ('[\'\\"]?(string)[\'\\"]? (was not declared|does not name a type)',
     'Missing #include <string> or using namespace std;.'),
    ('[\'\\"]?(vector|map|set|queue|stack|deque|pair)[\'\\"]? (was not declared|does not name a type)',
     'Missing the matching header (for example #include <vector>, <map>, <set>...) or using namespace std;.'),
    ('[\'\\"]?(sort|swap|min|max|reverse|unique|lower_bound|upper_bound)[\'\\"]? (was not declared|has not been declared)',  # noqa: E501
     'Missing #include <algorithm> or using namespace std;.'),
    ('[\'\\"]?(printf|scanf|puts|getchar|freopen)[\'\\"]? (was not declared|has not been declared)',
     'Missing #include <cstdio> (or <stdio.h>).'),
    ('was not declared in this scope',
     'A name (variable or function) is used before it is declared, or is misspelled. C/C++ are case-sensitive, and a variable can only be used inside the { } scope where it is declared.'),  # noqa: E501
    ('expected [\\"\'‘]?;[\\"\'’]?|expected [\'\\"‘]?;[\'\\"’]? before',
     'A ; is missing at the end of a statement. Look at the line just before the reported line as well.'),
    ('expected declaration before [\\"\'‘]?\\}|expected [\\"\'‘]?\\}[\\"\'’]? at end of input|expected [\\"\'‘]?\\{',
     'The number of curly braces { } does not match (one too many or too few).'),
    ('expected [\\"\'‘]?\\)[\\"\'’]?|expected primary-expression|expected [\\"\'‘]?\\([\\"\'’]?',
     'A parenthesis ( ) is missing or extra, or an expression is written wrongly.'),
    ('stray [\\"\'‘]?\\\\\\d+|stray [\\"\'‘]?\\\\|extended character',
     'The code contains a strange character, usually copied from Word, Zalo or the web (curly quotes “ ”, special spaces). Retype that character directly in the editor.'),  # noqa: E501
    ('no matching function for call|no match for [\\"\'‘]?operator|no match for call',
     'A function is called or an operator is used with the wrong data type or number of arguments.'),
    ('invalid conversion from|cannot convert',
     'A value of the wrong data type is assigned or passed (for example assigning a string to an integer).'),
    ('redefinition of|redeclaration of|conflicting declaration|has already been declared|duplicate (member|symbol)',
     'A name is declared twice in the same scope.'),
    ('lvalue required as left operand of assignment',
     'You may have used a single = where a comparison is needed (write ==), or assigned to something that cannot be assigned to.'),  # noqa: E501
    ('missing terminating [\\"\'] character',
     'The closing quote of a string or character is missing.'),
    ('invalid types .* for array subscript',
     '[ ] is used on something that is not an array, or the array index is not an integer.'),
    ('request for member .* which is of non-class type',
     'The dot (.) is used on a variable that is not a struct/class (for example an integer).'),
    ('control reaches end of non-void function',
     'A function has a return type but some path does not return any value.'),
    ('[\\"\'‘]?main[\\"\'’]? must return [\\"\'‘]?int',
     'The main function must return int.'),
    ('IndentationError|unexpected indent|expected an indented block',
     'Python: wrong indentation. Lines in the same block must be indented equally (do not mix Tab and spaces).'),
    ('SyntaxError: (EOL while scanning|unterminated string)',
     'Python: the closing quote of a string is missing.'),
    ('SyntaxError: invalid syntax|SyntaxError: expected',
     'Python: syntax error. Check the colon (:) after if/for/while/def, and the brackets and quotes of the reported line and the line just before it.'),  # noqa: E501
    ('is public, should be declared in a file named',
     'Java: the public class must be named Main (or the name the problem asks for).'),
    ('cannot find symbol',
     'Java: a name is used before it is declared, misspelled, or an import is missing.'),
    ('[\\"\'‘]?;[\\"\'’]? expected',
     'Java: a ; is missing at the end of a statement.'),
    ('Syntax error, [\\"\'‘]?;[\\"\'’]? expected|Fatal: Syntax error',
     'Pascal: syntax error, usually a missing ; or missing begin/end.'),
    ('Identifier not found',
     'Pascal: a name is used before it is declared or is misspelled.'),
]
QUOTES = str.maketrans({'\u2018': "'", '\u2019': "'", '\u201c': '"', '\u201d': '"'})
COMPILED = [(re.compile(pattern, re.IGNORECASE), hint) for pattern, hint in RULES]


def compile_hints(message):
    """Return up to MAX_HINTS distinct hints for the given compiler output (an empty list when nothing matches)."""
    if not message:
        return []
    text = re.sub(r'\x1b\[[0-9;]*[A-Za-z]', '', str(message))     # colours added by the compiler
    text = text.translate(QUOTES)                           # ‘ ’ “ ” -> ' so one pattern covers both locales
    hints = []
    for pattern, hint in COMPILED:
        if hint not in hints and pattern.search(text):
            hints.append(hint)
            if len(hints) == MAX_HINTS:
                break
    return [gettext(h) for h in hints]
