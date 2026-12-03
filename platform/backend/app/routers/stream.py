import asyncio
from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from ..kernel.runtime import Runtime

router = APIRouter()
FAULTS = {"generator_trip", "delay_shift", "wet_clean"}


@router.websocket("/ws/stream/{scenario_id}")
async def stream(ws: WebSocket, scenario_id: str):
    await ws.accept()
    runtime = Runtime(scenario_id)
    while True:
        try:
            deadline = asyncio.get_running_loop().time() + 0.1
            await ws.send_json(runtime.step().model_dump())
            while (remaining := deadline - asyncio.get_running_loop().time()) > 0:
                try:
                    msg = await asyncio.wait_for(ws.receive_json(), remaining)
                except asyncio.TimeoutError:
                    break
                if (
                    isinstance(msg, dict)
                    and msg.get("action") == "inject_fault"
                    and msg.get("type") in FAULTS
                ):
                    runtime.inject(msg["type"])
        except WebSocketDisconnect:
            return
