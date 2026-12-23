; Instalador da Teia para Windows: só para o usuário atual, sem pedir senha de administrador.
Unicode true
!include "MUI2.nsh"
Name "Teia"
OutFile "saida/Teia-${VERSAO}-instalador.exe"
InstallDir "$LOCALAPPDATA\Programs\Teia"
RequestExecutionLevel user
SetCompressor /SOLID lzma
!define MUI_ICON "saida/.icon-ico/icon.ico"
!define DESINSTALAR "Software\Microsoft\Windows\CurrentVersion\Uninstall\Teia"
!define MUI_FINISHPAGE_RUN "$INSTDIR\Teia.exe"
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "PortugueseBR"

Section
  SetOutPath "$INSTDIR"
  File /r "saida/win-unpacked/*.*"
  WriteUninstaller "$INSTDIR\Desinstalar.exe"
  CreateShortcut "$SMPROGRAMS\Teia.lnk" "$INSTDIR\Teia.exe"
  CreateShortcut "$DESKTOP\Teia.lnk" "$INSTDIR\Teia.exe"
  WriteRegStr HKCU "${DESINSTALAR}" "DisplayName" "Teia"
  WriteRegStr HKCU "${DESINSTALAR}" "DisplayVersion" "${VERSAO}"
  WriteRegStr HKCU "${DESINSTALAR}" "DisplayIcon" "$INSTDIR\Teia.exe"
  WriteRegStr HKCU "${DESINSTALAR}" "UninstallString" '"$INSTDIR\Desinstalar.exe"'
SectionEnd

; o mapa fica em %APPDATA%\Teia e não é apagado ao desinstalar
Section "Uninstall"
  Delete "$SMPROGRAMS\Teia.lnk"
  Delete "$DESKTOP\Teia.lnk"
  RMDir /r "$INSTDIR"
  DeleteRegKey HKCU "${DESINSTALAR}"
SectionEnd
