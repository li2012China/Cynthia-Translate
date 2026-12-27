"""使用本机缓存的 NSIS 构建 Windows 安装包（无需联网下载 electron-builder 二进制）。"""
import json
import os
import shutil
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STAGE = os.path.join(ROOT, 'installer', '.stage')
OUTPUT = os.path.join(ROOT, 'release', 'Cynthia Translate-1-win-x64.exe')
MAKENSIS = os.path.join(
    os.path.expanduser('~'), 'AppData', 'Local', 'electron-builder', 'Cache',
    'nsis', 'nsis-3.0.4.1', 'Bin', 'makensis.exe',
)
ICON = os.path.join(ROOT, 'assets', 'icon.ico')


def assemble():
    os.makedirs(STAGE, exist_ok=True)
    runtime = os.path.join(ROOT, 'node_modules', 'electron', 'dist')
    for name in os.listdir(runtime):
        if name in ('resources', 'electron.exe'):
            continue
        src = os.path.join(runtime, name)
        dst = os.path.join(STAGE, name)
        if os.path.isdir(src):
            shutil.copytree(src, dst, dirs_exist_ok=True)
        else:
            shutil.copy2(src, dst)
    shutil.copy2(os.path.join(runtime, 'electron.exe'), os.path.join(STAGE, 'Cynthia Translate.exe'))
    app = os.path.join(STAGE, 'resources', 'app')
    os.makedirs(app, exist_ok=True)
    for name in ('dist', 'electron', 'assets', 'package.json'):
        src = os.path.join(ROOT, name)
        dst = os.path.join(app, name)
        if os.path.isdir(src):
            shutil.copytree(src, dst, dirs_exist_ok=True)
        else:
            shutil.copy2(src, dst)


def nsis_script():
    q = lambda p: p.replace('"', '\\"')
    return f'''Unicode true
SetCompressor /SOLID lzma
!include "MUI2.nsh"

Name "Cynthia Translate 1"
OutFile "{q(OUTPUT)}"
InstallDir "$LOCALAPPDATA\\Programs\\Cynthia Translate"
InstallDirRegKey HKCU "Software\\Cynthia Translate" "InstallDir"
RequestExecutionLevel user

!define MUI_ICON "{q(ICON)}"
!define MUI_UNICON "{q(ICON)}"
!define MUI_ABORTWARNING
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "SimpChinese"

Section "安装 Cynthia Translate" SecMain
  SetOutPath "$INSTDIR"
  File /r "{q(STAGE)}\\*"
  WriteUninstaller "$INSTDIR\\uninstall.exe"
  CreateShortcut "$SMPROGRAMS\\Cynthia Translate.lnk" "$INSTDIR\\Cynthia Translate.exe" "" "$INSTDIR\\Cynthia Translate.exe" 0
  CreateShortcut "$DESKTOP\\Cynthia Translate.lnk" "$INSTDIR\\Cynthia Translate.exe" "" "$INSTDIR\\Cynthia Translate.exe" 0
  WriteRegStr HKCU "Software\\Cynthia Translate" "InstallDir" "$INSTDIR"
  WriteRegStr HKCU "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Cynthia Translate" "DisplayName" "Cynthia Translate 1"
  WriteRegStr HKCU "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Cynthia Translate" "UninstallString" '"$INSTDIR\\uninstall.exe"'
  WriteRegStr HKCU "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Cynthia Translate" "DisplayIcon" '"$INSTDIR\\Cynthia Translate.exe",0'
  WriteRegStr HKCU "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Cynthia Translate" "DisplayVersion" "1"
  WriteRegStr HKCU "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Cynthia Translate" "Publisher" "马太Matthew"
  WriteRegDWORD HKCU "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Cynthia Translate" "NoModify" 1
  WriteRegDWORD HKCU "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Cynthia Translate" "NoRepair" 1
SectionEnd

Section "卸载" SecUninstall
  Delete "$SMPROGRAMS\\Cynthia Translate.lnk"
  Delete "$DESKTOP\\Cynthia Translate.lnk"
  DeleteRegKey HKCU "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Cynthia Translate"
  DeleteRegKey HKCU "Software\\Cynthia Translate"
  RMDir /r "$INSTDIR"
SectionEnd
'''


def main():
    if not os.path.isfile(MAKENSIS):
        print('makensis not found:', MAKENSIS)
        return 1
    assemble()
    script = os.path.join(ROOT, 'installer', 'cynthia.nsi')
    with open(script, 'w', encoding='utf-8-sig') as file:
        file.write(nsis_script())
    os.makedirs(os.path.dirname(OUTPUT), exist_ok=True)
    result = subprocess.run([MAKENSIS, '/NOCD', script], cwd=os.path.dirname(script))
    if result.returncode == 0:
        print('installer:', OUTPUT, os.path.getsize(OUTPUT), 'bytes')
    return result.returncode


if __name__ == '__main__':
    sys.exit(main())
