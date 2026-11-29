"""MCP client: keeps one connection to mcp_server.py open in a background thread,
so the simple (non-async) agent loop can list and call tools over MCP.
"""
import asyncio
import os
import sys
import threading

from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client

SERVER = os.path.join(os.path.dirname(os.path.abspath(__file__)), "mcp_server.py")


class MCPBackend:
    def __init__(self):
        self.loop = asyncio.new_event_loop()
        self.ready = threading.Event()
        self.session = None
        self.error = None
        threading.Thread(target=self.loop.run_forever, daemon=True).start()
        asyncio.run_coroutine_threadsafe(self._connect(), self.loop)
        if not self.ready.wait(30) or self.error:
            raise RuntimeError(f"Could not start MCP server: {self.error}")

    async def _connect(self):
        try:
            params = StdioServerParameters(command=sys.executable, args=[SERVER],
                                           env=dict(os.environ))
            async with stdio_client(params) as (read, write):
                async with ClientSession(read, write) as session:
                    await session.initialize()
                    self.session = session
                    self.ready.set()
                    await asyncio.Event().wait()      # keep the connection open
        except Exception as e:
            self.error = e
            self.ready.set()

    def _run(self, coro):
        return asyncio.run_coroutine_threadsafe(coro, self.loop).result(timeout=60)

    def tool_schemas(self):
        """MCP tool list -> OpenAI function-calling format (descriptions included!)."""
        result = self._run(self.session.list_tools())
        return [{"type": "function", "function": {
                    "name": t.name, "description": t.description or "",
                    "parameters": t.input_schema}} for t in result.tools]

    def call(self, name, args):
        result = self._run(self.session.call_tool(name, args))
        text = "\n".join(c.text for c in result.content if hasattr(c, "text"))
        return f"Tool error: {text}" if result.is_error else text


_backend = None


def get_backend():
    global _backend
    if _backend is None:
        _backend = MCPBackend()
    return _backend
