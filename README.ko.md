# Aseprite Studio MCP

**에이전트가 Aseprite에서 그림을 그리고, 수정한 픽셀을 확인한 뒤 새 파일로 저장합니다.** 파일을 일괄 처리하거나 선택 확장을 설치해 열린 탭에서 함께 작업할 수 있습니다.

[English](README.md) · [설치 가이드](docs/install.md) · [데모 갤러리](docs/gallery.md) · [검증 범위](docs/validation.ko.md) · [MIT](LICENSE)

![과수원 마을의 돌길을 걷는 여우 배달부 Pip](examples/Orchard.png)

[마을 원본](examples/Pip-Orchard-Village.aseprite) · [오프라인 갤러리 내려받기](https://github.com/HYEXE/aseprite-studio-mcp/releases/download/v0.9.0-beta.4/aseprite-studio-gallery.html) · [타일맵 제작법](docs/maps.md)

## Beta 4 · Live 연결 진단과 복구

`aseprite-studio-mcp doctor --live`로 서버와 설치된 확장, 실행 중인 확장 버전을 비교합니다. 중단된 요청의 잠금이 남았다면 `--recover`를 추가하세요. 복구 후 문서 상태를 확인한 뒤 편집을 이어가세요. 기존 MCP 도구와 등록 이름은 그대로 유지됩니다. [변경 기록](CHANGELOG.md)

## Google Antigravity

[설정과 재현 방법](docs/antigravity.md) · [실제 모델이 만든 원본](examples/AgyStar.aseprite)

macOS Antigravity CLI 1.6.1의 실제 모델이 status → create → analyze를 호출했습니다. 생성된 8×8 파일을 새 Aseprite 프로세스로 열어 청록색 5픽셀과 투명 59픽셀을 모두 확인했습니다. GUI 채팅과 Antigravity를 통한 Live 편집은 별도로 검증하지 않았습니다.

## 설치

Node.js 22.16 이상과 Lua 스크립트를 지원하는 Aseprite가 필요합니다. Aseprite 실행 파일은 포함하지 않습니다. Aseprite Studio MCP는 HYEXE의 독립 프로젝트이며 Aseprite 개발사와 제휴 관계가 없습니다.

[npm](https://www.npmjs.com/package/aseprite-studio-mcp)에서 최신 베타를 설치하고 진단할 수 있습니다.

```sh
npm install -g --ignore-scripts aseprite-studio-mcp@beta
aseprite-studio-mcp doctor
```

소스를 받았다면 프로젝트 폴더에서 실행하세요.

```sh
npm ci --ignore-scripts
npm run build
node server.mjs doctor
node server.mjs install --client codex --dry-run
```

배포 파일을 받았다면 다음 명령으로 설치합니다.

```sh
npm install -g --ignore-scripts ./aseprite-studio-mcp-0.9.0-beta.4.tgz
aseprite-studio-mcp doctor
```

아래 명령은 전역 설치 기준입니다. 소스 설치 시 `aseprite-studio-mcp`를 `node server.mjs`로 바꾸세요.

| 클라이언트 | 등록 명령 | 확인 |
|---|---|---|
| Codex | `aseprite-studio-mcp install --client codex` | `codex mcp get aseprite-studio` |
| Claude Code | `aseprite-studio-mcp install --client claude` | `claude mcp get aseprite-studio` |
| Google Antigravity | `aseprite-studio-mcp install --client antigravity --project` | `aseprite-studio-mcp doctor --client antigravity --project` |
| Cursor | `aseprite-studio-mcp install --client cursor --project` | `cursor-agent mcp list-tools aseprite-studio` |

기존 사용자와의 호환성을 위해 MCP 등록 이름은 **aseprite-studio**로 유지합니다. 사용 중인 클라이언트 하나를 선택하고 등록 후 새 세션을 시작하세요. Codex와 Claude Code의 기본 범위는 사용자 계정입니다. Cursor의 --project는 현재 폴더의 .cursor/mcp.json을 사용합니다.

- Antigravity는 기본적으로 ~/.gemini/config/mcp_config.json을 사용하며 --project로 지정하면 현재 폴더의 .agents/mcp_config.json에 등록합니다. 프로젝트 신뢰 상태와 /mcp 화면을 확인하세요. 기존 비활성 항목은 자동으로 활성화하지 않습니다.
- 설치와 진단에 같은 --dir, --name, --compact, --project 옵션을 지정하세요. doctor는 앱과 agy를 구별하고 지정된 설정과 현재 실행 경로를 비교합니다. 진단만으로 Google 모델을 호출하지 않습니다.
- 설치 전 설정만 보려면 --dry-run을 추가하세요. --dir은 그림을 저장할 폴더를 지정합니다.
- 기본 작업 폴더는 설치 패키지의 경우 홈 아래 Documents/Aseprite Studio, 소스의 경우 프로젝트 아래 sprites입니다.
- 실행 파일을 찾지 못하면 ASEPRITE_PATH에 바이너리 절대 경로를 지정하세요. Steam 보조 라이브러리는 ASEPRITE_STEAM_LIBRARY로 지정합니다.
- 기존 등록이 다른 서버 경로를 가리키는 경우 이전 등록을 확인한 뒤 교체하세요. 제거 방법은 [설치 가이드](docs/install.md)에 있습니다.

## 첫 작업

> aseprite-studio로 투명한 16×16 캔버스에 금색 픽셀 다섯 개로 별을 그리고 star로 저장해 줘. 중심을 흰색으로 바꾸기 전에 변경 영역을 보여 줘. 한 픽셀만 바뀐다면 star-v2로 저장해 줘.

원본을 유지하며 새 파일을 만듭니다. reviewId로 검토한 원본과 작업 계획의 일치 여부를, guard로 변경 픽셀 수와 영역을 제한할 수 있습니다. 둘 다 선택 사항입니다. [도구별 입력 예시](docs/operations.md)

## 애니메이션과 게임 에셋

| 대기 · 6프레임 | 걷기 · 8프레임 |
|:---:|:---:|
| ![Pip 대기](examples/Idle.gif) | ![Pip 걷기](examples/Walk.gif) |

- [Pip 원본](examples/Pip-Courier.aseprite)에서 장화 레이어만 읽어 기준 지면과 재생 시간을 확인합니다. [애니메이션](docs/animation.md)
- [물약병 수정](examples/repair/compare.png)에서는 팔레트 밖 색, 고립 픽셀과 반투명 픽셀을 찾아 네 픽셀만 고칩니다.
- [과수원 마을](docs/maps.md)은 네이티브 타일맵과 캐릭터 경로를 Tiled JSON 및 PNG 아틀라스로 내보냅니다.

## 실행 모드와 진단

기본 모드에는 배치 12개와 Live 10개가 있습니다. 등록할 때 --compact를 지정하면 새 그림 제작과 조회용 도구 4개만 aseprite-studio-compact로 등록됩니다.

열린 문서를 다루려면 작업을 저장하고 Aseprite를 종료한 뒤 `aseprite-studio-mcp extension`을 실행하세요. 편집기를 다시 열고 `aseprite-studio-mcp doctor --live`로 확인하세요. 요청 파일 읽기와 응답 파일 쓰기만 허용하면 됩니다. 같은 OS 계정의 프로세스가 통신 폴더에 접근할 수 있으므로 신뢰하는 환경에서만 사용하세요. [Live 안내](docs/live.md) · [보안 경계](SECURITY.md)

macOS Steam판에서 실제 Aseprite를 검증했습니다. Linux ARM64는 서버와 설치, Windows는 경로 단위 테스트까지 확인했습니다. Claude Code는 로컬 모델 응답으로 실제 도구 호출을 검사했고 Cursor는 CLI 도구 검색과 별도 SDK 호출까지 확인했습니다. [검증 상세](docs/validation.ko.md)

[기여 방법](CONTRIBUTING.md) · [배포 절차](docs/release.md) · [벤치마크](bench/README.md) · [변경 이력](CHANGELOG.md)
