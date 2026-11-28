"""Smart Health AI Backend package.

Keep package initialization side-effect free: importing ``app.main`` from here
creates a circular import when FastAPI loads ``app.main`` as its entrypoint.
"""

__version__ = "0.1.0"
