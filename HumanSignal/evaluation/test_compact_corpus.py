import json
import unittest
from pathlib import Path
from validate_compact_corpus import MAX_DATASET_BYTES, validate_dataset


class CompactCorpusTests(unittest.TestCase):
    def test_checked_in_corpus_is_small_and_valid(self):
        result = validate_dataset(Path(__file__).with_name("compact_corpus.json").read_bytes())
        self.assertLessEqual(result["bytes"], MAX_DATASET_BYTES)
        self.assertEqual(result["records"], 32)
        self.assertGreaterEqual(result["benignEmoji"], 5)

    def test_rejects_data_not_marked_synthetic(self):
        payload = {"schemaVersion": 1, "syntheticOnly": False, "records": []}
        with self.assertRaisesRegex(ValueError, "synthetic"):
            validate_dataset(json.dumps(payload).encode("utf-8"))

    def test_rejects_author_identifiers(self):
        payload = {"schemaVersion": 1, "syntheticOnly": True, "records": [{
            "id":"x1", "label":"Benign", "sourceGroup":"synthetic-a",
            "language":"en", "scenario":"ordinary", "text":"Synthetic sample 😊",
            "username":"not-allowed"
        }]}
        with self.assertRaisesRegex(ValueError, "unexpected fields"):
            validate_dataset(json.dumps(payload).encode("utf-8"))

    def test_rejects_a_corpus_over_the_byte_budget(self):
        with self.assertRaisesRegex(ValueError, "limit"):
            validate_dataset(b" " * (MAX_DATASET_BYTES + 1))


if __name__ == "__main__":
    unittest.main()
