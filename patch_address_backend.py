import sys

def patch_repo():
    path = "../api/fast-api_backend/app/company/repositories/address.py"
    with open(path, "r") as f:
        content = f.read()
    
    if "def get_by_branch_id" in content:
        return
        
    addition = """
    async def get_by_branch_id(
        self, db: AsyncSession, branch_id: uuid.UUID
    ) -> Optional[Address]:
        stmt = select(Address).where(
            Address.branch_id == branch_id, Address.is_deleted.is_(False)
        )
        result = await db.execute(stmt)
        return result.scalars().first()
"""
    with open(path, "a") as f:
        f.write(addition)

def patch_service():
    path = "../api/fast-api_backend/app/company/services/address.py"
    with open(path, "r") as f:
        content = f.read()
        
    if "def get_by_branch_id" in content:
        return
        
    addition = """
    async def get_by_branch_id(self, db: AsyncSession, branch_id: uuid.UUID) -> Optional[AddressDTO]:
        address = await self.address_repo.get_by_branch_id(db, branch_id)
        if not address:
            return None
        return AddressDTO.model_validate(address)
"""
    with open(path, "a") as f:
        f.write(addition)

def patch_routes():
    path = "../api/fast-api_backend/app/company/routes/v1/address.py"
    with open(path, "r") as f:
        content = f.read()
        
    if "def get_address_by_branch" in content:
        return
        
    addition = """
@router.get("/by-branch/{branch_id}", response_model=AddressDTO)
async def get_address_by_branch(
    branch_id: uuid.UUID,
    db: DBSessionDep,
    service: AddressServiceDep,
) -> AddressDTO:
    from fastapi import HTTPException
    address = await service.get_by_branch_id(db=db, branch_id=branch_id)
    if not address:
        raise HTTPException(status_code=404, detail="Address not found")
    return address
"""
    with open(path, "a") as f:
        f.write(addition)

patch_repo()
patch_service()
patch_routes()
print("Address Backend patched successfully")
