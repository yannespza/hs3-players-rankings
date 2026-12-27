"""Escreve os dados de versão que o Windows mostra nas Propriedades do programa. Uso: python versao_win.py 1.0.9 > versao_win.txt"""
import sys

v = (sys.argv[1] if len(sys.argv) > 1 else "1.0.0").split(".")
n = tuple(int(x) for x in (v + ["0"] * 4)[:4])
t = ".".join(v)
print(f"""VSVersionInfo(
  ffi=FixedFileInfo(filevers={n}, prodvers={n}, mask=0x3f, flags=0x0, OS=0x40004, fileType=0x1, subtype=0x0, date=(0, 0)),
  kids=[
    StringFileInfo([StringTable('041604B0', [
      StringStruct('CompanyName', 'yannespza'),
      StringStruct('FileDescription', "HS3 Player's Rankings"),
      StringStruct('FileVersion', '{t}'),
      StringStruct('InternalName', 'HS3PlayersRankings'),
      StringStruct('OriginalFilename', 'HS3PlayersRankings.exe'),
      StringStruct('ProductName', "HS3 Player's Rankings"),
      StringStruct('ProductVersion', '{t}'),
      StringStruct('LegalCopyright', 'Codigo aberto: github.com/yannespza/hs3-players-rankings')])]),
    VarFileInfo([VarStruct('Translation', [0x0416, 1200])])
  ]
)""")
