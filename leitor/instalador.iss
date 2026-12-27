; Instala só para o usuário, sem pedir administrador. Não toca na pasta do jogo.
[Setup]
AppId={{7E0C2B0B-3F55-4C1E-9D43-7B6A53C3A0F1}
AppName=HS3 Player's Rankings
AppVersion={#Versao}
AppPublisher=yannespza
AppPublisherURL=https://hs3-players-rankings.vercel.app
AppSupportURL=https://github.com/yannespza/hs3-players-rankings
VersionInfoVersion={#Versao}
VersionInfoCompany=yannespza
VersionInfoProductName=HS3 Player's Rankings
VersionInfoDescription=Instalador do leitor HS3 Player's Rankings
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
Name: "{userprograms}\Desinstalar HS3 Player's Rankings"; Filename: "{uninstallexe}"
Name: "{userdesktop}\HS3 Player's Rankings"; Filename: "{app}\HS3PlayersRankings.exe"; Tasks: atalho

[Run]
Filename: "{app}\HS3PlayersRankings.exe"; Description: "Abrir agora"; Flags: nowait postinstall skipifsilent

[UninstallRun]
Filename: "{cmd}"; Parameters: "/C taskkill /F /IM HS3PlayersRankings.exe"; Flags: runhidden; RunOnceId: "fechar"

; a desinstalação não deixa nada no PC: sai também o que o leitor guardou (conta, histórico e ajustes)
[UninstallDelete]
Type: filesandordirs; Name: "{localappdata}\HS3PlayersRankings"

[Messages]
ConfirmUninstall=Remover o %1 deste PC?%n%nSaem o programa, os atalhos e tudo o que ele guardou aqui. O save do jogo não muda e a sua conta no site continua.%n%nSe você criou a conta pelo leitor, anote antes o código de recuperação que ele mostra: é com ele que você entra pelo site.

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
