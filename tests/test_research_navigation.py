"""Regression coverage for surgical production-menu replacement."""
from pathlib import Path
import runpy
import unittest

update = runpy.run_path(str(Path(__file__).resolve().parents[1] / 'scripts/research-navigation.py'))['update']

class ResearchNavigationTests(unittest.TestCase):
    def test_nested_research_dropdown_replaced_without_changing_neighbours(self):
        before='<ul><li><a>Academics</a><ul><li><a href="courses.html">Courses</a></li></ul></li>'
        research='<li class="menu-item-has-children"><a class="sf-with-ul-pre">Research</a><ul><li><a href="research-and-development.html">Research and Development Cell</a></li><li><a href="central-facilities.html">Central Facilities</a></li></ul></li>'
        after='<li><a>Student Life</a><ul><li><a href="nss.html">NSS</a></li></ul></li></ul>'
        self.assertEqual(update(before+research+after),before+'<li class="menu-item kingster-normal-menu"><a href="/research/">Research</a></li>'+after)
    def test_commented_menus_and_body_content_preserved(self):
        source='<!-- <li><a>Research</a></li> --><article><h1>Research</h1><p>Existing production content</p></article>'
        self.assertEqual(update(source),source)
    def test_update_is_idempotent(self):
        source='<ul><li><a href="research.html">Research</a></li></ul>'
        self.assertEqual(update(update(source)),update(source))

if __name__=='__main__':
    unittest.main()
