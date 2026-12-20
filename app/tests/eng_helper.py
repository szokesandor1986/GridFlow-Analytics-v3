"""A műszaki rajzok technológiaváltója gombsor (nem legördülő lista): a tesztek ezen át választanak típust.

A gombsor az Erőművek fejezetben van (#engHost); `scope` a `.gf-engineering` elem (vagy annak szülője) lokátora."""


class Tech:
    def __init__(self, scope):
        self.scope = scope

    def _group(self):
        return self.scope.locator(".gf-eng-types")

    def select_option(self, tech):
        self._group().locator('[data-tech="%s"]' % tech).click()

    def scroll_into_view_if_needed(self):
        self._group().scroll_into_view_if_needed()

    def pressed(self):
        return self._group().locator('[aria-pressed="true"]').get_attribute("data-tech")
