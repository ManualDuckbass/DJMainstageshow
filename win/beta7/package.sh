set -eu
cd "$(dirname "$0")"
bash build
python setupgen.py
makensis -INPUTCHARSET UTF8 setup.nsi
7z x -y -oInspect6 ../../Mainstage-Beta-Setup-2.0.0.14-x64.exe
python verify6.py
