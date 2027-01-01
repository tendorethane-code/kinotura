; Installer for one person, without administrator rights. Built in CI with Inno Setup.
#ifndef AppVersion
  #define AppVersion "1.0.0"
#endif
[Setup]
AppId={{6C0C8D5E-6F0B-4C36-9E0A-4B1F0B6D2A71}
AppName=Kinotura
AppVersion={#AppVersion}
AppPublisher=Kinotura
DefaultDirName={localappdata}\Programs\Kinotura
DisableProgramGroupPage=yes
DisableDirPage=yes
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir=bin
OutputBaseFilename=Kinotura-Setup
SetupIconFile=kinotura.ico
UninstallDisplayIcon={app}\Kinotura.exe
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
ChangesAssociations=yes
CloseApplications=yes
[Files]
Source: "bin\Release\net48\*"; DestDir: "{app}"; Excludes: "*.pdb,*.xml"; Flags: recursesubdirs ignoreversion
[Icons]
Name: "{autoprograms}\Kinotura"; Filename: "{app}\Kinotura.exe"
Name: "{autodesktop}\Kinotura"; Filename: "{app}\Kinotura.exe"; Tasks: desktop
[Tasks]
Name: desktop; Description: "Buat ikon di desktop"
[Registry]
Root: HKCU; Subkey: "Software\Classes\Kinotura.Naskah"; ValueType: string; ValueData: "Naskah Kinotura"; Flags: uninsdeletekey
Root: HKCU; Subkey: "Software\Classes\Kinotura.Naskah\DefaultIcon"; ValueType: string; ValueData: "{app}\Kinotura.exe,0"
Root: HKCU; Subkey: "Software\Classes\Kinotura.Naskah\shell\open\command"; ValueType: string; ValueData: """{app}\Kinotura.exe"" ""%1"""
Root: HKCU; Subkey: "Software\Classes\.kinotura"; ValueType: string; ValueData: "Kinotura.Naskah"; Flags: uninsdeletevalue
; .fdx and .fountain may belong to another program already: only offered under "Buka dengan".
Root: HKCU; Subkey: "Software\Classes\.fdx\OpenWithProgids"; ValueType: string; ValueName: "Kinotura.Naskah"; ValueData: ""; Flags: uninsdeletevalue
Root: HKCU; Subkey: "Software\Classes\.fountain\OpenWithProgids"; ValueType: string; ValueName: "Kinotura.Naskah"; ValueData: ""; Flags: uninsdeletevalue
[Run]
Filename: "{app}\Kinotura.exe"; Description: "Buka Kinotura"; Flags: nowait postinstall skipifsilent
