from html.parser import HTMLParser

class QAHTMLParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.tags = []
        self.errors = 0
    def handle_starttag(self, tag, attrs):
        self.tags.append(tag)
    def handle_endtag(self, tag):
        if not self.tags:
            print(f'Error: Unmatched closing tag </{tag}>')
            self.errors += 1
            return
        last_tag = self.tags.pop()
        if last_tag != tag:
            void_elements = {'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr'}
            while last_tag in void_elements and self.tags:
                last_tag = self.tags.pop()
            if last_tag != tag:
                print(f'Warning: Mismatched tag: started <{last_tag}>, closed </{tag}>')
                self.errors += 1

try:
    with open('thank-you.html', 'r', encoding='utf-8') as f:
        html_content = f.read()
    parser = QAHTMLParser()
    parser.feed(html_content)
    print(f'HTML Parser Validation (thank-you.html): Completed with {parser.errors} mismatched tag warnings.')
except Exception as e:
    print('Exception during parse:', e)
