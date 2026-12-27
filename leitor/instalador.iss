; Instala só para o usuário, sem pedir administrador. Não toca na pasta do jogo.
[Setup]
AppId={{7E0C2B0B-3F55-4C1E-9D43-7B6A53C3A0F1}
AppName=HS3 Player's Rankings
AppVersion={#Versao}
AppPublisher=yannespza
DefaultDirName={localappdata}\Programs\HS3PlayersRankings
DisableProgramGroupPage=yes
DisableDirPage=yes
PrivilegesRequired=lowest
OutputDir=saida
OutputBaseFilename=HS3PlayersRankings-Setup
SetupIconFile=icone.ico
UninstallDisplayIcon={app}\HS3PlayersRankings.exe
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
CloseApplications=no
InfoBeforeFile=leia.txt

[Languages]
Name: "pt"; MessagesFile: "compiler:Languages\BrazilianPortuguese.isl"

[Tasks]
Name: "atalho"; Description: "Criar atalho na área de trabalho"

[InstallDelete]
Type: filesandordirs; Name: "{app}\_internal"

[Files]
Source: "dist\HS3PlayersRankings\*"; DestDir: "{app}"; Flags: recursesubdirs ignoreversion

[Icons]
Name: "{userprograms}\HS3 Player's Rankings"; Filename: "{app}\HS3PlayersRankings.exe"
Name: "{userdesktop}\HS3 Player's Rankings"; Filename: "{app}\HS3PlayersRankings.exe"; Tasks: atalho

[Run]
Filename: "{app}\HS3PlayersRankings.exe"; Description: "Abrir agora"; Flags: nowait postinstall skipifsilent

[UninstallRun]
Filename: "{cmd}"; Parameters: "/C taskkill /F /IM HS3PlayersRankings.exe"; Flags: runhidden; RunOnceId: "fechar"

[Registry]
Root: HKCU; Subkey: "Software\Microsoft\Windows\CurrentVersion\Run"; ValueType: none; ValueName: "HS3PlayersRankings"; Flags: uninsdeletevalue dontcreatekey

[Code]
// o leitor fica perto do relógio e não fecha pelo aviso do Windows: o instalador fecha antes de trocar os arquivos
function PrepareToInstall(var NeedsRestart: Boolean): String;
var
  R: Integer;
begin
  Exec(ExpandConstant('{cmd}'), '/C taskkill /F /IM HS3PlayersRankings.exe', '', SW_HIDE, ewWaitUntilTerminated, R);
  Sleep(800);
  Result := '';
end;
