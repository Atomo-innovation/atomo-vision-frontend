import sys

def patch_device_service():
    path = "../api/fast-api_backend/app/device/services/device.py"
    with open(path, "r") as f:
        content = f.read()
    
    if "def get_device_config_by_name" in content:
        return
        
    addition = """
    async def get_device_config_by_name(self, db: AsyncSession, device_name: str) -> dict:
        device = await self.device_repo.get_by_device_name(db, device_name)
        if not device:
            return {}
            
        assignment = await self.company_device_repo.get_current_by_device_id(db, device.device_id)
        
        return {
            "device_id": str(device.device_id),
            "company_id": str(assignment.company_id) if assignment and assignment.company_id else None,
            "branch_id": str(assignment.branch_id) if assignment and assignment.branch_id else None
        }
"""
    with open(path, "a") as f:
        f.write(addition)

def patch_device_routes():
    path = "../api/fast-api_backend/app/device/routes/v1/device.py"
    with open(path, "r") as f:
        content = f.read()
        
    if "def get_device_config_by_name" in content:
        return
        
    addition = """
@router.get("/by-name/{device_name}/config")
@handle_device_errors
async def get_device_config_by_name(
    device_name: str,
    db: DBSessionDep,
    service: DeviceServiceDep,
) -> dict:
    return await service.get_device_config_by_name(db=db, device_name=device_name)
"""
    with open(path, "a") as f:
        f.write(addition)

patch_device_service()
patch_device_routes()
print("Backend patched successfully")
