import sqlite3
import unittest
import radar
import living

class RadarTests(unittest.TestCase):
    def setUp(self):
        self.c=sqlite3.connect(":memory:")
        self.c.row_factory=sqlite3.Row
        self.c.execute("CREATE TABLE nodes(id TEXT PRIMARY KEY,kind TEXT)")
        self.c.execute("INSERT INTO nodes VALUES('c1','concept')")
        living.schema(self.c)
        radar.schema(self.c)
    def tearDown(self):
        self.c.close()
    def test_unknown_is_not_gap(self):
        self.assertTrue(all(t["status"]=="untested" for t in radar.state(self.c)["topics"]))
    def test_gap_updates_linked_map(self):
        with self.c: radar.link(self.c,{"topic":"tokens","concept":"c1"})
        with self.c: radar.answer(self.c,{"topic":"tokens","answer":0})
        self.assertEqual(radar.map_status(self.c)["c1"],"gap")
        self.assertEqual(living.state(self.c),[])
        with self.c: radar.answer(self.c,{"topic":"tokens","answer":1})
        self.assertEqual(radar.map_status(self.c)["c1"],"recognized")
    def test_review_records_evidence(self):
        with self.c: radar.link(self.c,{"topic":"tokens","concept":"c1"})
        with self.c: radar.review(self.c,{"topic":"tokens","response":"Subword segmentation","level":2,"feedback":"Explains mechanism"})
        self.assertEqual(living.state(self.c)[0]["assessor"],"codex")
    def test_invalid_answer(self):
        with self.assertRaises(ValueError): radar.answer(self.c,{"topic":"tokens","answer":99})

if __name__=="__main__":
    unittest.main()
