"""Build the inline prompt for one judgement: rubric and set in one message, no file to read.
The rubric is the panel's own. To print one prompt: PYTHONPATH=<panel directory> python3 inline.py <set> <order>"""

import json, sys

PRE = '''You are one reviewer on a blind code-review panel. Everything you need is in this message. Do not use any tool: read no files, run no commands, search nothing, use no web access, save no notes or memories and start no subagents. A reply that used any tool call is discarded.

'''
POST = '''
Reply with only the JSON object the instructions describe, and nothing else.
'''


def prompt(s, o, rubric):
    key = json.load(open('key/sets-key.json'))['sets']
    labels = sorted(key[s]['orders'][o]['labels'])
    head = rubric.format(n=len(labels), labels=', '.join(labels))
    head = head.replace(', "lines_read": 0}', '}').replace(
        ' `lines_read` is the number of lines of this file that you read.', ''
    )
    assert 'lines_read' not in head
    return PRE + head + open(f'sets/{s}-order{o}.txt').read() + POST, labels


if __name__ == '__main__':
    from rubric import HEAD

    p, _ = prompt(sys.argv[1], sys.argv[2], HEAD)
    sys.stdout.write(p)
