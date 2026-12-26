"""Lays a grid of points flat with as little pull as can be: as rigid as possible, triangle by triangle."""
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import splu


def unroll(P, T, turns=40):
    """P (rows, columns, 3), T a first guess in metres; gives T in metres."""
    r, c = P.shape[:2]
    k = np.arange(r * c).reshape(r, c)
    a, b, d, e = k[:-1, :-1].ravel(), k[:-1, 1:].ravel(), k[1:, :-1].ravel(), k[1:, 1:].ravel()
    I = np.concatenate([np.stack([a, b, e], 1), np.stack([a, e, d], 1)])
    V, U = P.reshape(-1, 3), T.reshape(-1, 2).astype(float).copy()
    p = V[I]
    x = p[:, 1] - p[:, 0]
    lx = np.maximum(np.linalg.norm(x, axis=1), 1e-9)
    x = x / lx[:, None]
    y = p[:, 2] - p[:, 0]
    u = np.einsum("ij,ij->i", x, y)
    v = np.maximum(np.linalg.norm(y - u[:, None] * x, axis=1), 1e-7)
    Q = np.zeros((len(I), 3, 2))
    Q[:, 1, 0], Q[:, 2, 0], Q[:, 2, 1] = lx, u, v
    g = U[I]
    if np.median((g[:, 1, 0] - g[:, 0, 0]) * (g[:, 2, 1] - g[:, 0, 1]) - (g[:, 2, 0] - g[:, 0, 0]) * (g[:, 1, 1] - g[:, 0, 1])) < 0:
        Q[:, :, 1] *= -1                                  # keep the hand of the first guess
    rows, cols, vals, W = [], [], [], []
    for i in range(3):
        j, o = (i + 1) % 3, (i + 2) % 3
        s, t = Q[:, i] - Q[:, o], Q[:, j] - Q[:, o]
        w = np.clip(np.einsum("ij,ij->i", s, t) / np.maximum(np.abs(s[:, 0] * t[:, 1] - s[:, 1] * t[:, 0]), 1e-9), .02, 20) / 2
        W.append(w)
        for m, n, f in ((i, i, 1), (j, j, 1), (i, j, -1), (j, i, -1)):
            rows.append(I[:, m]), cols.append(I[:, n]), vals.append(f * w)
    n = len(V)
    L = coo_matrix((np.concatenate(vals), (np.concatenate(rows), np.concatenate(cols))), (n, n)).tocsc()
    L = L + coo_matrix(([1.0], ([0], [0])), (n, n)).tocsc()
    solve = splu(L)
    for _ in range(turns):
        g, S = U[I], np.zeros((len(I), 2, 2))
        for i in range(3):
            j = (i + 1) % 3
            S += W[i][:, None, None] * np.einsum("ij,ik->ijk", g[:, i] - g[:, j], Q[:, i] - Q[:, j])
        A, _, B = np.linalg.svd(S)
        B[:, 1] *= np.sign(np.linalg.det(A @ B))[:, None]
        R = A @ B
        rhs = np.zeros((n, 2))
        for i in range(3):
            j = (i + 1) % 3
            f = W[i][:, None] * np.einsum("ijk,ik->ij", R, Q[:, i] - Q[:, j])
            np.add.at(rhs, I[:, i], f)
            np.add.at(rhs, I[:, j], -f)
        rhs[0] += U[0]
        U = solve.solve(rhs)
    return U.reshape(r, c, 2)
