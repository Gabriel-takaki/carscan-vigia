import os
import tempfile
from pathlib import Path
import pytest
from fastapi.testclient import TestClient

TEST_DIR=Path(tempfile.mkdtemp(prefix='carscan-test-'))
os.environ['DATABASE_URL']=f'sqlite:///{TEST_DIR}/test.db'
os.environ['CARSCAN_ENV']='development'
from carscan.db import Base,engine
from carscan.main import app

@pytest.fixture
def client():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    with TestClient(app) as c:
        yield c
