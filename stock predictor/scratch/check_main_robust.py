import re

main_js_path = r"c:\Users\JAYRAJ\Desktop\stock predictor\static\js\main.js"

with open(main_js_path, "r", encoding="utf-8") as f:
    content = f.read()

brackets_map = {')': '(', '}': '{', ']': '['}
stack = []
line_map = []
errors = []

in_string = None # '"', "'", or '`'
in_line_comment = False
in_block_comment = False
escaped = False

lines = content.splitlines()
for line_idx, line in enumerate(lines, 1):
    in_line_comment = False
    i = 0
    while i < len(line):
        char = line[i]
        
        if in_block_comment:
            if char == '*' and i + 1 < len(line) and line[i+1] == '/':
                in_block_comment = False
                i += 2
                continue
            i += 1
            continue
            
        if in_line_comment:
            break
            
        if in_string:
            if escaped:
                escaped = False
                i += 1
                continue
            if char == '\\':
                escaped = True
                i += 1
                continue
            if char == in_string:
                in_string = None
            elif in_string == '`' and char == '$' and i + 1 < len(line) and line[i+1] == '{':
                stack.append('`_template_expr')
                line_map.append(line_idx)
                in_string = None
                i += 2
                continue
            i += 1
            continue
            
        # Code mode
        if char == '/' and i + 1 < len(line) and line[i+1] == '/':
            in_line_comment = True
            break
        if char == '/' and i + 1 < len(line) and line[i+1] == '*':
            in_block_comment = True
            i += 2
            continue
            
        if char in ["'", '"', '`']:
            in_string = char
            escaped = False
            i += 1
            continue
            
        if char in '({[':
            stack.append(char)
            line_map.append(line_idx)
        elif char in ')}]':
            if not stack:
                errors.append(f"Unmatched closing char '{char}' at line {line_idx}")
            else:
                top = stack.pop()
                line_map.pop()
                if top == '`_template_expr' and char == '}':
                    in_string = '`'
                    escaped = False
                else:
                    if top == '`_template_expr':
                        errors.append(f"Mismatched closing char inside template expression: opened with '${{' but closed with '{char}' at line {line_idx}")
                    elif char in brackets_map:
                        expected = brackets_map[char]
                        if top != expected:
                            errors.append(f"Mismatched char: opened with '{top}' but closed with '{char}' at line {line_idx}")
        i += 1

open_brackets = [item for item in stack if item != '`_template_expr']
if open_brackets:
    errors.append(f"Still open: {list(zip(stack, line_map))}")

print(f"Brackets/Parentheses Balance Errors: {len(errors)}")
for err in errors:
    print(err)
