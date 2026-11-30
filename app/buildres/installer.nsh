; Soplo · añadidos al instalador NSIS
; Acceso «Desinstalar Soplo» en el menú Inicio que abre directamente el asistente de desinstalación.
!macro customInstall
  CreateDirectory "$SMPROGRAMS\Soplo"
  CreateShortCut "$SMPROGRAMS\Soplo\Desinstalar Soplo.lnk" "$INSTDIR\Uninstall Soplo.exe" "" "$INSTDIR\Uninstall Soplo.exe" 0 SW_SHOWNORMAL "" "Abre el asistente para desinstalar Soplo"
!macroend
!macro customUnInstall
  Delete "$SMPROGRAMS\Soplo\Desinstalar Soplo.lnk"
  Delete "$SMPROGRAMS\Soplo\Soplo.lnk"
  RMDir "$SMPROGRAMS\Soplo"
  RMDir /r "$LOCALAPPDATA\soplo-updater"
!macroend
