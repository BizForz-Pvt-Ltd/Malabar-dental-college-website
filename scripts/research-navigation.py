"""Update only Research menu items, preserving surrounding production HTML."""
from html.parser import HTMLParser
from pathlib import Path


class ResearchMenus(HTMLParser):
    def __init__(self, source):
        super().__init__(convert_charrefs=True)
        self.source = source
        self.lines = [0]
        for line in source.splitlines(keepends=True):
            self.lines.append(self.lines[-1] + len(line))
        self.stack = []
        self.anchor = None
        self.items = []

    def source_offset(self):
        line, column = self.getpos()
        return self.lines[line-1] + column

    def handle_starttag(self, tag, attrs):
        if tag == 'li':
            self.stack.append({'start': self.source_offset(), 'research': False})
        elif tag == 'a':
            self.anchor = {'owner': self.stack[-1] if self.stack else None, 'text': []}

    def handle_data(self, text):
        if self.anchor is not None:
            self.anchor['text'].append(text)

    def handle_endtag(self, tag):
        if tag == 'a' and self.anchor is not None:
            if ' '.join(''.join(self.anchor['text']).split()) == 'Research' and self.anchor['owner'] is not None:
                self.anchor['owner']['research'] = True
            self.anchor = None
        elif tag == 'li' and self.stack:
            item = self.stack.pop()
            if item['research']:
                end = self.source.index('>', self.source_offset()) + 1
                self.items.append((item['start'], end))


def research_spans(source):
    parser = ResearchMenus(source)
    parser.feed(source)
    # If malformed legacy HTML nests a Research item, replace its outer menu once.
    items = sorted(parser.items)
    return [item for item in items if not any(a <= item[0] and b >= item[1] and (a,b) != item for a,b in items)]


def update(source):
    for start, end in reversed(research_spans(source)):
        source = source[:start] + '<li class="menu-item kingster-normal-menu"><a href="/research/">Research</a></li>' + source[end:]
    return source


if __name__ == '__main__':
    changed = 0
    for path in Path('.').glob('*.html'):
        original = path.read_bytes().decode('utf-8')
        result = update(original)
        if result != original:
            path.write_bytes(result.encode('utf-8'))
            changed += 1
    print(f'Updated Research navigation in {changed} production pages.')
