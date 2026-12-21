# 버전별 검증 범위

## 0.9.0-beta.5 Agent Skill

[시험 과제](skill.md)는 투명한 12×12 하트 안에 초록색 한 픽셀을 일부러 넣고, 허용한 세 색을 기준으로 분석한 뒤 복사본에서 오류를 수정하는 작업입니다. 원본 Ruby와 수정본 RubyFixed를 새 Aseprite 1.3.18.7 프로세스에서 열어 모든 RGBA 값을 비교했습니다.

| 클라이언트 | Skill 사용 검증 방법 | 수정 위치 | 보존된 픽셀 |
|---|---|---|---|
| Codex CLI | 실제 모델, 명시적 Skill 호출과 Pixel receipt 확인 | (6, 5) | 143/144 |
| Cursor Agent | 실제 모델, 명시적 Skill 호출과 Pixel receipt 확인 | (5, 5) | 143/144 |
| Google Antigravity CLI | 실제 모델, SKILL.md 읽기와 Pixel receipt 확인 | (6, 5) | 143/144 |
| Claude Code | 실제 CLI에서 슬래시 명령으로 Skill 본문이 전달됐는지 로컬 HTTP 응답기로 확인 | (5, 5) | 143/144 |

네 클라이언트 모두 create, analyze, review, edit, 재분석, compare_images를 실행했습니다. Claude Code는 원격 모델을 호출하지 않았습니다. 재현하려면 별도 시험용 Claude MCP 설정 파일을 만들어 `node tests/clients/claude-local.mjs /absolute/path/to/.mcp.json --skill`을 실행합니다. 저장한 두 파일은 `aseprite -b --script-param before=Ruby.aseprite --script-param after=RubyFixed.aseprite --script tests/clients/skill-repair.lua`로 검사할 수 있습니다. 시험은 배치 편집에 한정됩니다.

## 0.9.0-beta.4 개발 검증

macOS Apple Silicon과 Steam Aseprite 1.3.18.7(API 42)에서 각 CLI에 별도 출력 폴더를 지정했습니다. 파일 생성 후 독립된 편집기 프로세스가 모든 픽셀을 다시 읽었습니다. 아래 결과는 배치 도구 `status → create → analyze`에 해당합니다. 데스크톱 채팅과 네 모델의 Live 편집을 포함하지 않습니다.

| 클라이언트 | 호출 방식 | 저장 결과 |
|---|---|---|
| Codex CLI 0.179.0 | 실제 모델, 시험용 세 도구의 호출 승인 | 8×8, 64픽셀 일치 |
| Cursor Agent CLI 2026.12.15-99da7c2 | 실제 모델, 프로젝트에서 세 도구만 지정해 허용 | 8×8, 64픽셀 일치 |
| Google Antigravity CLI 1.6.1 | 실제 모델, 세션에 한해 세 도구 허용 | 8×8, 64픽셀 일치 |
| Claude Code 2.1.336 | 실제 CLI, 로컬 HTTP 응답으로 도구 순서 지정, 원격 모델 미호출 | 4×4, 16픽셀 일치 |

Codex와 Cursor의 첫 비대화형 실행은 도구 승인이 없어 중단됐습니다. CLI 종료 코드와 별개로 도구 호출 성공과 출력 파일을 확인해야 합니다. 8×8 시험은 [Antigravity 가이드](antigravity.md)의 동일한 지시문과 `tests/clients/antigravity.lua`를 사용했습니다. Claude Code의 별도 실험은 `tests/clients/claude-local.mjs`에서 재현할 수 있습니다.

`scripts/verify-npm.mjs`의 공개 레지스트리 검증은 기존 beta.3 아카이브 및 공개 태그에 대해 실행했습니다. 버전 지연, 404 및 네트워크 오류는 `tests/reliability.test.mjs`의 모의 응답으로 확인합니다. beta.4 태그의 실제 게시 후 작업은 해당 버전 게시 시 검증해야 합니다.

### 실제 Live 연결 복구

서버 beta.4와 실행 중인 beta.2 확장의 조합에서 `live_create`가 거부됐고 탭은 생성되지 않았습니다. beta.4 확장을 설치한 직후에는 설치 버전과 실행 버전 차이를 진단했습니다. 재시작 후에는 종료된 시험 프로세스가 만든 잠금 시간을 과거로 설정해 `doctor --live --recover`를 시험했습니다. 존재하지 않는 세션의 생성 요청도 별도로 거부되는지 확인했습니다.

별도 시험 탭에 465픽셀을 그린 후 4픽셀을 고쳤습니다. 팔레트 이탈 3개, 고립 픽셀 1개, 반투명 픽셀 1개, 좌우 비대칭 4개가 모두 0이 됐습니다. 서로 겹칠 수 있는 지표입니다. 실행 취소와 재실행 후에는 각각 수정 전후의 전체 픽셀 배열을 비교했습니다.

## 0.9.0-beta.3 배포 경로

[GitHub Actions 인증 점검](https://github.com/HYEXE/aseprite-studio-mcp/actions/runs/50644182356)에서 npm OIDC 인증과 패키지 설치를 확인했습니다. 실제 게시 결과는 [베타 배포 이력](https://github.com/HYEXE/aseprite-studio-mcp/actions/workflows/beta.yml)에서 버전별로 확인할 수 있습니다.

## 0.9.0-beta.2 검증 범위

## Google Antigravity

macOS Antigravity CLI 1.6.1의 별도 작업 폴더에서 프로젝트 설치를 두 번 실행해 installed와 unchanged를 확인했습니다. 헤드리스 기본 실행은 승인 대화상자가 없어 거부됐습니다. 사용자 동의 후 해당 세션에 status, create, analyze만 허용했습니다. 모델이 실제 세 도구를 순서대로 호출했고 검증 결과는 true였습니다. 별도 Aseprite 1.3.18.7 프로세스가 [AgyStar](../examples/AgyStar.aseprite)의 64픽셀을 전부 검사했습니다. 예상한 5픽셀만 #28AE91FF이며 59픽셀은 완전 투명입니다. GUI 앱은 경로만 탐지했고 원격 모델을 통한 Live 작업은 미검증입니다. 원본 세션 로그는 배포하지 않습니다.

## 이전 0.9.0-beta.1 검증 기록

공개 전 로컬 시험판입니다. 설치 파일에는 Aseprite와 AI 클라이언트가 포함되지 않습니다. 개인 계정의 연결 정보가 바뀌지 않도록 별도 클라이언트 설정 폴더와 테스트 프로젝트를 썼습니다.

| 대상 | 방법 | 판정 범위 |
|---|---|---|
| Codex CLI 0.173.0 | 별도 CODEX_HOME에 등록하고 app-server의 임시 스레드에서 mcpServerStatus/list와 mcpServer/tool/call을 호출 | 로컬 API에서 22개 도구 확인, status → create → analyze 실행. 외부 모델 판단은 미검증 |
| Claude Code 2.1.336 | 별도 CLAUDE_CONFIG_DIR에서 mcp get으로 연결 확인. --bare와 --strict-mcp-config로 실제 CLI를 실행하고 로컬 HTTP 테스트 서버가 세 가지 tool_use를 차례로 지시 | CLI가 실제 Aseprite를 통해 작성한 파일과 픽셀 수를 검사. 원격 Claude 모델은 호출하지 않음 |
| Cursor Agent CLI 2026.12.15-99da7c2 | 격리된 HOME에서 공식 CLI를 설치하고 프로젝트 .cursor/mcp.json을 활성화한 뒤 mcp list-tools 실행 | Cursor에서 22개 도구 확인. 같은 설정의 SDK 검사는 별도 경로. 외부 모델 요청은 자동 승인 검토에서 차단돼 Cursor 자체 호출은 미검증 |
| macOS ARM64 | Steam Aseprite 1.3.18.7, API 42, Node 24.12.0 | 실제 Batch 및 Live 연결 |
| Linux ARM64 | Docker node:24-bookworm-slim, Node 24.22.3 | 패키지 설치, stdio, 확장 파일 설치, Aseprite 미설치 오류 확인. Linux용 편집기 미실행 |
| Windows | win32 경로와 설정 생성 단위 테스트, CI 행렬 작성 | 실제 Windows와 편집기 미실행. 원격 CI 미실행 |

## 재현

소스에서 npm ci --ignore-scripts와 npm run build 후 npm run check, npm run test:unit, npm run test:portable을 사용합니다. npm test는 실제 편집기가 필요합니다. TEST_SERVER에 절대 경로를 지정하면 배포 패키지의 진입점을 검사할 수 있습니다.

tests/clients는 실제 클라이언트별 검증 코드입니다. 모두 비어 있는 시험용 폴더와 별도 그림 저장 폴더를 사용하세요. codex.mjs는 별도 CODEX_HOME에 등록한 기본 모드 서버가 필요합니다. claude-local.mjs는 신뢰하는 단일 서버 JSON 파일의 절대 경로를 인자로 받으며 외부 API 키 없이 도구를 호출할 수 있게 모델 응답만 로컬에서 생성합니다. registered.mjs는 단일 서버 JSON 설정을 실제 SDK에 전달합니다. 생성된 시험 그림은 저장 폴더에 남습니다.

CLI가 보낸 그림은 4×4 캔버스에서 중앙 2×2가 #28AE91인 투명 이미지입니다. 저장 후 검증과 분석 결과에서 가시 픽셀 네 개를 확인합니다. 모델의 과제 이해나 생성 품질을 평가하는 실험은 아닙니다.
