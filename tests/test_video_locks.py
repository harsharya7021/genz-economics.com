"""python3 -m unittest discover -s tests"""
import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "scripts"))
import check_video_locks as c  # noqa: E402


class Locks(unittest.TestCase):
    def test_only_a_refusal_proves_a_lock(self):
        self.assertEqual(c.verdict(401, 401, 401), "locked")
        self.assertEqual(c.verdict(401, 401, 404), "locked")  # no download was ever made
        self.assertIn("OPEN", c.verdict(200, 401, 401))
        self.assertIn("OPEN", c.verdict(401, 401, 200))
        self.assertIn("not confirmed", c.verdict(404, 404, 404))
        self.assertIn("not confirmed", c.verdict("timed out", 401, 401))

    def test_every_video_on_the_site_is_checked(self):
        posts = os.path.join(c.ROOT, "_posts")
        used = sum("\nstream_id:" in open(os.path.join(posts, f), encoding="utf-8").read() for f in os.listdir(posts))
        self.assertEqual(len(c.videos()), used)


if __name__ == "__main__":
    unittest.main()
