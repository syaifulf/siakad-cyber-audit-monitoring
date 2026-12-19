"""Compile the one-dimensional forest to equivalent float32 intervals."""
import json
from pathlib import Path
import numpy as np
from insights import model

forest = model()
cuts = sorted({v for tree in forest.estimators_ for v in tree.tree_.threshold if v >= 0})
edges = np.array(cuts, dtype=np.float32)
edges = np.where(edges > cuts, np.nextafter(edges, np.float32(-np.inf)), edges)
edges = np.unique(edges)
points = np.append(edges, np.float32(10))
scores = forest.decision_function(points[:, None])
test = np.linspace(0, 4, 10000, dtype=np.float32)
np.testing.assert_allclose(scores[np.searchsorted(edges, test)], forest.decision_function(test[:, None]))
Path(__file__).with_name("forest.json").write_text(json.dumps({
    "edges": edges.tolist(), "scores": scores.round(10).tolist()
}, separators=(",", ":")) + "\n")
