"""A műszaki rajzok technológiaváltója gombsor (nem legördülő lista): a tesztek ezen át választanak típust.

A rajzok a technológiaoldalon vannak (technologia.html, #engHost), a gombsor ott az oldal tetején (#tcNav) áll;
`scope` a `.gf-engineering` elem (vagy annak szülője) lokátora."""


class Tech:
    def __init__(self, scope):
        self.scope = scope

    def _group(self):
        own = self.scope.locator(".gf-eng-types")
        return own if own.count() else self.scope.page.locator("#tcNav .gf-eng-types")

    def select_option(self, tech):
        self._group().locator('[data-tech="%s"]' % tech).click()

    def scroll_into_view_if_needed(self):
        self._group().scroll_into_view_if_needed()

    def pressed(self):
        return self._group().locator('[aria-pressed="true"]').get_attribute("data-tech")
