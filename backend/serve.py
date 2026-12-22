"""What `npm start` runs: one server for the built frontend and the API, the way Render does."""

import os

import uvicorn


def address() -> tuple[str, int]:
    """Render names the port and needs every network interface. Otherwise only this computer."""
    port = os.environ.get("PORT")
    return ("0.0.0.0", int(port)) if port else ("127.0.0.1", 8000)


def main() -> None:
    host, port = address()
    uvicorn.run("backend.main:app", host=host, port=port)


if __name__ == "__main__":
    main()
