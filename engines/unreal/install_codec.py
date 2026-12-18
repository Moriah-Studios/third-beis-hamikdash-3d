"""Install pinned MIT meshoptimizer v1.1 codec sources before running UBT."""
from pathlib import Path
from urllib.request import urlopen
from hashlib import sha256

module = "ThirdBeisHaMikdashEnginePack"
target = Path(__file__).resolve().parent / module / "Source" / module / "Private" / "Codec"
target.mkdir(parents=True, exist_ok=True)
pins = {
    "indexcodec.cpp": "f98c84b7ee1bc15b075fdba430b8c2d69b21ff9ff7e782b9ff84a6db8f8c8e19",
    "meshoptimizer.h": "6639dec5362e20e7f2093e7eb11d6728d0d0c87f102b7ffa4e52248e22e1af2a",
    "vertexcodec.cpp": "6e76ae9946f6a550f5a357d1a365e8abad4489cea533b6973e054b4fc8a85f6b",
    "vertexfilter.cpp": "a773dcdc20bb4401a737d7cb0a0d047311a819e1efc55bfc0d1fb6e62c88d574",
}
for name, digest in pins.items():
    path = target / name
    if name.endswith(".cpp"):
        path = path.with_suffix(".inl")
    if not path.is_file() or sha256(path.read_bytes()).hexdigest() != digest:
        url = "https://raw.githubusercontent.com/zeux/meshoptimizer/v1.1/src/" + name
        with urlopen(url, timeout=30) as response:
            data = response.read()
        if sha256(data).hexdigest() != digest:
            raise ValueError(name)
        path.write_bytes(data)
    # Keep third-party code out of Unreal unity builds, avoid PCH conflicts,
    # and silence UE5 strict -Werror/-Wshadow/-Wundef checks on vendor sources.
    if name.endswith(".cpp"):
        (target / name).write_text(
            '#include "HAL/Platform.h"\n'
            'THIRD_PARTY_INCLUDES_START\n'
            '#include "meshoptimizer.h"\n'
            '#include "' + path.name + '"\n'
            'THIRD_PARTY_INCLUDES_END\n'
        )
