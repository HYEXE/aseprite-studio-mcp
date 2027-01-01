# ![Aseprite Studio MCP — 여우 배달부 Pip이 과수원 마을을 걷는 모습](.github/assets/orchard.gif)

<div align="center">

**AI 에이전트와 함께 픽셀 아트와 애니메이션을 만드세요.**

[![npm 베타](https://img.shields.io/npm/v/aseprite-studio-mcp/beta?label=npm%20beta&color=cf5836)](https://www.npmjs.com/package/aseprite-studio-mcp)
[![CI](https://github.com/HYEXE/aseprite-studio-mcp/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/HYEXE/aseprite-studio-mcp/actions/workflows/ci.yml)
[![MIT 라이선스](https://img.shields.io/badge/license-MIT-5767a3)](https://github.com/HYEXE/aseprite-studio-mcp/blob/main/LICENSE)

[English](README.md) · [데모](https://hyexe.github.io/aseprite-studio-mcp/?lang=ko) · [설치](#빠른-시작) · [예제](#예제) · [Live](#실시간-편집) · [도구 안내](docs/operations.md)

</div>

Aseprite Studio MCP는 **Codex, Claude Code, Cursor, Google Antigravity**를 내 컴퓨터의 [Aseprite](https://www.aseprite.org/)에 연결합니다. 어떤 픽셀이 바뀔지 미리 보고 새 파일로 저장하거나, 에이전트가 열린 탭에 그리는 모습을 실시간으로 확인할 수 있습니다.

## 빠른 시작

**Node.js 22.16 이상**과 **Lua 스크립트를 지원하는 Aseprite**가 필요합니다. 편집기는 별도로 구매해야 합니다. 첫 예제는 편집기 창을 열지 않아도 실행됩니다.

```sh
npm install -g --ignore-scripts aseprite-studio-mcp@beta
aseprite-studio-mcp doctor
```

**클라이언트를 하나 선택하세요.** 아래 항목을 펼쳐 등록 명령을 실행한 뒤 새 세션을 시작하세요. 등록 전에 설정을 미리 보려면 `install` 명령에 `--dry-run`을 추가하세요.

<details>
<summary><strong>Codex</strong> · 사용자 계정에 등록</summary>

```sh
aseprite-studio-mcp install --client codex
codex mcp get aseprite-studio
```

</details>

<details>
<summary><strong>Claude Code</strong> · 사용자 계정에 등록</summary>

```sh
aseprite-studio-mcp install --client claude
claude mcp get aseprite-studio
```

</details>

<details>
<summary><strong>Cursor</strong> · 현재 프로젝트에 등록</summary>

프로젝트 루트에서 첫 명령을 실행하세요. `.cursor/mcp.json`에 추가된 항목을 확인하고 Cursor에서 서버를 활성화하세요. Cursor CLI가 설치돼 있다면 두 번째 명령으로 도구 목록을 확인할 수 있습니다.

```sh
aseprite-studio-mcp install --client cursor --project
cursor-agent mcp list-tools aseprite-studio
```

</details>

<details>
<summary><strong>Google Antigravity</strong> · 현재 프로젝트에 등록</summary>

프로젝트 루트에서 실행하세요. `.agents/mcp_config.json`에 등록된 설정을 확인하고 `/mcp`에서 서버를 다시 불러오세요. [Antigravity 설정과 권한 안내](docs/antigravity.md)

```sh
aseprite-studio-mcp install --client antigravity --project
aseprite-studio-mcp doctor --client antigravity --project
```

</details>

npm 설치본은 기본적으로 홈 폴더 아래 `Documents/Aseprite Studio`에 그림을 저장합니다. 다른 폴더를 사용하려면 등록할 때 `--dir`로 지정하세요. [소스·배포 파일 설치 및 문제 해결](docs/install.md)

### 전용 Agent Skill 추가하기

프로젝트 폴더에서 `aseprite-studio-mcp skill --client codex`를 실행하세요. 다른 클라이언트라면 `codex`를 `claude`, `cursor` 또는 `antigravity`로 바꾸세요. 새 세션에서 Skill을 불러오면 그림 분석부터 수정 전 검토와 저장 후 비교까지 안내합니다. [설치와 사용 예제](docs/skill.md) · [Agent Skill 비교 실험과 Mochi 데모](bench/skill/README.md) · [공식 MCP Registry](https://registry.modelcontextprotocol.io/v0.1/servers/io.github.HYEXE%2Faseprite-studio-mcp/versions/latest)

### 첫 작업으로 한 픽셀만 바꿔 보기

기본 도구 구성에서 아래 문장을 에이전트에게 보내세요. 같은 이름의 파일이 이미 있다면 새 이름을 사용하세요.

> aseprite-studio로 투명한 9×9 캔버스에 금색 픽셀 다섯 개로 십자 모양을 그려 줘. 중심은 (4, 4)야. star로 저장하고 16배로 확대해서 보여 줘. 가운데만 흰색으로 바꾸면 어떻게 될지 미리 확인해 줘. 정확히 한 픽셀만 바뀐다면 검토한 대로 star-v2에 저장하고 두 파일을 비교해 줘.

![금색 십자, 중심을 흰색으로 바꾼 결과, 변경된 한 픽셀을 표시한 분홍색 점](docs/media/star-review.png)

**왼쪽부터** · `star.aseprite` · `star-v2.aseprite` · 바뀐 한 픽셀을 표시한 분홍색 점

수정본은 원본과 다른 이름으로 저장됩니다. 한 픽셀만 바뀌도록 제한하려면 `review`와 `edit`에 모두 `guard.maxPixels`를 `1`로 지정하세요. 검토 결과의 `reviewId`를 `edit`에 전달하면 원본과 수정 계획이 그대로인지 확인합니다.

## 예제

브라우저에서 [Pip의 동작을 프레임별로 확인](https://hyexe.github.io/aseprite-studio-mcp/?lang=ko#pip)하거나 [마을의 타일 레이어와 이동 경로](https://hyexe.github.io/aseprite-studio-mcp/?lang=ko#village)를 살펴보세요.

### 물약병에서 네 픽셀만 고치기

![물약병 수정 전과 후, 바뀐 네 픽셀을 분홍색으로 표시한 비교 결과](examples/repair/compare.png)

혼자 떨어진 점 하나를 지우고, 반투명해진 하이라이트를 복원하고, 밝은 초록색 두 픽셀을 바꿨습니다. [원본](examples/repair/potion.aseprite)과 [수정본](examples/repair/elixir.aseprite)을 그림 폴더에 복사한 뒤 에이전트에게 `compare_images`로 `potion`과 `elixir`를 비교해 달라고 해 보세요.

### 여우 배달부 Pip 움직이기

| 대기 · 6프레임 | 걷기 · 8프레임 |
| :---: | :---: |
| ![기다리는 Pip](examples/Idle.gif) | ![걷는 Pip](examples/Walk.gif) |

[레이어가 분리된 캐릭터 원본](examples/Pip-Courier.aseprite)으로 시작하세요. 에이전트에게 Walk 태그에서 재생 시간이 100ms와 다른 프레임을 찾고 [어니언 스킨 미리보기](examples/Walk-onion.png)를 만들어 달라고 해 보세요. [애니메이션 가이드](docs/animation.md)

### 배너 속 과수원 마을 만들기

Pip은 두 개의 타일 레이어 위에서 **124프레임의 경로**를 따라 걷습니다. [마을 원본](examples/Pip-Orchard-Village.aseprite)을 Aseprite에서 열거나 [오프라인 플레이어](https://raw.githubusercontent.com/HYEXE/aseprite-studio-mcp/main/docs/gallery.html)를 내려받아 **Path grid**를 켜고 발걸음을 따라가 보세요.

[타일맵 제작법](docs/maps.md) · [Tiled 지도](examples/village/map.tmj) · [이동 경로](examples/village/route.json) · [전체 데모 갤러리](docs/gallery.md)

## 실시간 편집

작업을 저장하고 Aseprite를 종료하세요. 클라이언트에 등록한 것과 같은 CLI로 Live 확장을 설치합니다.

```sh
aseprite-studio-mcp extension
```

Aseprite를 다시 열고 `aseprite-studio-mcp doctor --live`를 실행하세요. 확장이 요청하면 `studio-live` 폴더의 `request.json` 읽기와 `response.json` 쓰기만 허용하세요. 에이전트에게 `live_status`로 연결을 확인하고 **새 탭**에 첫 그림을 그리도록 요청하세요.

<details>
<summary><strong>연결이 끊기거나 버전이 다르다고 나오나요?</strong></summary>

- 설치된 확장이 구버전이면 업데이트하세요. 실행 중인 버전만 오래됐다면 Aseprite를 재시작하세요.
- 종료된 클라이언트가 잠금을 남겼다면 `aseprite-studio-mcp doctor --live --recover`를 실행하세요. 이전 편집이 이미 적용됐을 수 있으니 다시 요청하기 전에 그림을 확인하세요.
- 편집기를 찾지 못하면 `ASEPRITE_PATH`에 실행 파일 경로를 지정하세요. [운영체제별 경로](docs/install.md) · [Live 복구](docs/live.md)

</details>

신뢰할 수 있는 작업 폴더를 사용하세요. Live는 저장하지 않은 그림에도 접근합니다. 같은 OS 계정의 다른 프로세스가 통신 폴더를 읽을 수 있고 AI 클라이언트가 도구 결과를 모델 제공사에 보낼 수 있습니다. [보안 안내](SECURITY.md)

## 도구 구성

| 구성 | 도구 | 추천 작업 |
| --- | --- | --- |
| 기본 | 파일 작업 12개 + Live 10개 | 편집, 분석, 애니메이션, 타일맵 |
| `--compact` | `pixel_art`, `inspect`, `read_pixels`, `render` | 새 그림 제작과 조회 |

기본 서버 이름은 `aseprite-studio`입니다. 등록할 때 `--compact`를 추가하면 `aseprite-studio-compact`로 등록됩니다.

## 검증 범위

Codex, Cursor, Antigravity CLI의 실제 모델이 각각 8×8 그림을 만들고 분석했습니다. 별도 Aseprite 프로세스로 64픽셀을 모두 확인했습니다. Claude Code는 로컬 모델 응답으로 같은 세 도구를 실행했습니다. 네 클라이언트의 시험은 파일 작업 기준이며, Live 편집은 macOS Apple Silicon과 Aseprite 1.3.18.7에서 별도로 검증했습니다.

CI는 macOS, Windows, Linux에서 패키지를 검사합니다. Windows와 Linux의 실제 편집기 세션 및 데스크톱 채팅은 아직 검증하지 않았습니다. [검증 상세](docs/validation.ko.md) · [벤치마크](bench/README.md)

## 기여하기

다른 버전의 편집기에서 문제를 발견했다면 운영체제와 클라이언트 버전, 재현할 수 있는 작은 예제를 첨부해 [이슈를 등록해 주세요](https://github.com/HYEXE/aseprite-studio-mcp/issues/new/choose). 개인 경로와 비공개 작업물은 제거해 주세요.

[기여 방법](CONTRIBUTING.md) · [변경 기록](CHANGELOG.md) · [배포 절차](docs/release.md) · [MIT 라이선스](LICENSE) · [저작권 고지](NOTICE.md)

Aseprite Studio MCP는 HYEXE가 만든 독립 [Model Context Protocol](https://modelcontextprotocol.io/) 서버이며 Aseprite 개발사와 제휴 관계가 없습니다.
