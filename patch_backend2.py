import os

def patch_file(filepath, replacements):
    with open(filepath, 'r') as f:
        content = f.read()
    
    for old, new in replacements:
        if old in content:
            content = content.replace(old, new)
        else:
            print(f"Warning: Could not find snippet in {filepath}")
            
    with open(filepath, 'w') as f:
        f.write(content)

# 1. Update device.py (service)
device_service_path = "/home/ohm-vyas/Downloads/api/fast-api_backend/app/device/services/device.py"
device_service_replacements = [
    (
"""    DEVICE_ROLE_SLAVE,
    DEVICE_ROLES,
    DEVICE_STATUS_INACTIVE,
    DEVICE_STATUSES,
)""",
"""    DEVICE_ROLE_SLAVE,
    DEVICE_ROLES,
    DEVICE_STATUS_INACTIVE,
    DEVICE_STATUS_ACTIVE,
    DEVICE_STATUSES,
)"""
    ),
    (
"""            existing_serial.updated_at = datetime.now(timezone.utc)
            db.add(existing_serial)""",
"""            existing_serial.updated_at = datetime.now(timezone.utc)
            existing_serial.status = DEVICE_STATUS_ACTIVE
            db.add(existing_serial)"""
    ),
    (
"""            existing_mac.updated_at = datetime.now(timezone.utc)
            db.add(existing_mac)""",
"""            existing_mac.updated_at = datetime.now(timezone.utc)
            existing_mac.status = DEVICE_STATUS_ACTIVE
            db.add(existing_mac)"""
    ),
    (
"""                "device_role": DEVICE_ROLE_SLAVE,
                "status": DEVICE_STATUS_INACTIVE,
            },""",
"""                "device_role": DEVICE_ROLE_SLAVE,
                "status": DEVICE_STATUS_ACTIVE,
            },"""
    ),
    (
"""                "device_role": DEVICE_ROLE_MASTER,
                "status": DEVICE_STATUS_INACTIVE,
            },""",
"""                "device_role": DEVICE_ROLE_MASTER,
                "status": DEVICE_STATUS_ACTIVE,
            },"""
    ),
    (
"""        dispatch_event(_event)
        return dto
""",
"""        dispatch_event(_event)
        return dto

    async def set_device_inactive(
        self, db: AsyncSession, mac_id: str
    ) -> None:
        device = await self.device_repo.get_by_mac_id(db, mac_id)
        if device:
            device.status = DEVICE_STATUS_INACTIVE
            device.updated_at = datetime.now(timezone.utc)
            db.add(device)
            await db.flush()
"""
    )
]

patch_file(device_service_path, device_service_replacements)
print("device_service.py patched")

# 2. Update device.py (routes)
device_route_path = "/home/ohm-vyas/Downloads/api/fast-api_backend/app/device/routes/v1/device.py"
device_route_replacements = [
    (
"""from app.device.schemas.device import (
    DeviceCreate,""",
"""from app.device.schemas.device import (
    SetInactiveRequest,
    DeviceCreate,"""
    ),
    (
"""@router.delete("/{id}", response_model=DeviceDTO)
@handle_device_errors
async def delete_device(
    id: uuid.UUID,
    db: DBSessionDep,
    service: DeviceServiceDep,
    actor: Annotated[UserDTO, Depends(RequirePermission("factory_reset_device"))],
) -> DeviceDTO:
    return await service.delete_device(db=db, device_id=id, actor=actor)
""",
"""@router.delete("/{id}", response_model=DeviceDTO)
@handle_device_errors
async def delete_device(
    id: uuid.UUID,
    db: DBSessionDep,
    service: DeviceServiceDep,
    actor: Annotated[UserDTO, Depends(RequirePermission("factory_reset_device"))],
) -> DeviceDTO:
    return await service.delete_device(db=db, device_id=id, actor=actor)

@router.post(
    "/set-inactive",
    status_code=status.HTTP_200_OK,
)
@handle_device_errors
async def set_device_inactive(
    body: SetInactiveRequest,
    db: DBSessionDep,
    service: DeviceServiceDep,
) -> dict:
    await service.set_device_inactive(db=db, mac_id=body.mac_id)
    return {"status": "success"}
"""
    )
]

patch_file(device_route_path, device_route_replacements)
print("device_route.py patched")

# 2b. Add SetInactiveRequest schema
device_schema_path = "/home/ohm-vyas/Downloads/api/fast-api_backend/app/device/schemas/device.py"
schema_code = """
class SetInactiveRequest(BaseModel):
    mac_id: str
"""
with open(device_schema_path, 'a') as f:
    f.write(schema_code)
print("device schema patched")

# 3. Update role.py
role_route_path = "/home/ohm-vyas/Downloads/api/fast-api_backend/app/device_role/routes/v1/role.py"
role_route_replacements = [
    (
"""@router.post("/reset")
def reset_role(role_service: RoleServiceDep):
    role_service.reset_role()
    return {"status": "success"}""",
"""@router.post("/reset")
def reset_role(role_service: RoleServiceDep):
    role = role_service.get_role()
    if role and role.mac:
        import httpx
        try:
            with httpx.Client() as client:
                client.post("http://127.0.0.1:8000/v1/devices/set-inactive", json={"mac_id": role.mac}, timeout=2.0)
        except Exception:
            pass
    role_service.reset_role()
    return {"status": "success"}"""
    )
]

patch_file(role_route_path, role_route_replacements)
print("role.py patched")
