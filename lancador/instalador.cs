// Instala o programa so para este usuario, sem pedir administrador: copia os arquivos, cria os atalhos e aparece em "Aplicativos instalados".
// Rodar de novo atualiza. As pastas dados/ (diario e preferencias) e cache/ nunca sao trocadas.
// O mesmo codigo, compilado sem o pacote dentro, vira o desinstalar.exe.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Net;
using System.Reflection;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

static class Instalador {
  const string Nome = "goofy ahh lul", Exe = Nome + ".exe", Remover = "desinstalar.exe";
  // Tudo que o instalador cria na pasta. A remocao so toca nestes nomes.
  static readonly string[] Nossos = { "node", "lib", "public", "server.mjs", "package.json", "LEIA-ME.txt", Exe, Remover };
  static string destino, menu, mesa, inicio, chave;

  static void Locais(string teste) {
    Func<Environment.SpecialFolder, string> p = f => Environment.GetFolderPath(f);
    destino = teste != null ? Path.Combine(teste, "app") : Path.Combine(p(Environment.SpecialFolder.LocalApplicationData), "Programs", Nome);
    menu = teste != null ? Path.Combine(teste, "menu") : p(Environment.SpecialFolder.Programs);
    mesa = teste != null ? Path.Combine(teste, "mesa") : p(Environment.SpecialFolder.DesktopDirectory);
    inicio = teste != null ? Path.Combine(teste, "inicio") : p(Environment.SpecialFolder.Startup);
    chave = @"Software\Microsoft\Windows\CurrentVersion\Uninstall\goofy-ahh-lul" + (teste != null ? "-teste" : "");
  }
  static string Em(string nome) { return Path.Combine(destino, nome); }
  static string Atalho(string pasta) { return Path.Combine(pasta, Nome + ".lnk"); }
  static Stream Pacote() { return Assembly.GetExecutingAssembly().GetManifestResourceStream("programa.zip"); }
  static string Versao() { var v = Assembly.GetExecutingAssembly().GetName().Version; return v.Major + "." + v.Minor + "." + v.Build; }

  // ---------- atalhos
  static dynamic Lnk(string arquivo) { dynamic shell = Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell")); return shell.CreateShortcut(arquivo); }
  static void CriarAtalho(string pasta, string opcoes) {
    Directory.CreateDirectory(pasta);
    dynamic a = Lnk(Atalho(pasta));
    a.TargetPath = Em(Exe); a.Arguments = opcoes; a.WorkingDirectory = destino; a.Description = "Ajuda na seleção de campeões do LoL"; a.Save();
  }
  // So apaga o atalho que abre a copia instalada; o de uma versao em .zip fica.
  static void TirarAtalho(string pasta) {
    string f = Atalho(pasta);
    if (File.Exists(f) && string.Equals((string)Lnk(f).TargetPath, Em(Exe), StringComparison.OrdinalIgnoreCase)) File.Delete(f);
  }

  // ---------- programa aberto
  static string Pedir(string rota, string corpo) {
    var r = (HttpWebRequest)WebRequest.Create("http://127.0.0.1:" + (Environment.GetEnvironmentVariable("PORTA") ?? "4747") + rota);
    r.Proxy = null; r.Timeout = 2500;
    if (corpo != null) { r.Method = "POST"; r.ContentType = "application/json"; using (var w = new StreamWriter(r.GetRequestStream())) w.Write(corpo); }
    using (var x = r.GetResponse()) using (var l = new StreamReader(x.GetResponseStream())) return l.ReadToEnd();
  }
  static bool Aberto() { try { string t = Pedir("/api/status", null); return t.Contains("\"pronto\"") && t.Contains("\"progresso\""); } catch (Exception) { return false; } }
  // Pede para o programa sair, como o botao Encerrar da tela. Nao mata processo nenhum.
  static void FecharAberto() {
    if (!Aberto()) return;
    try { Pedir("/api/encerrar", "{}"); } catch (Exception) { }
    for (int i = 0; i < 20 && Aberto(); i++) Thread.Sleep(250);
    if (Aberto()) throw new Exception("O programa está aberto e não fechou. Encerre pelo ícone perto do relógio e tente de novo.");
    Thread.Sleep(700); // o icone perto do relogio sai logo depois do servidor
  }

  // ---------- arquivos
  static void Mover(string de, string para) { if (Directory.Exists(de)) Directory.Move(de, para); else File.Move(de, para); }
  static bool Existe(string f) { return File.Exists(f) || Directory.Exists(f); }
  static void Apagar(string f) { if (Directory.Exists(f)) Directory.Delete(f, true); else if (File.Exists(f)) File.Delete(f); }
  // Antivirus e o proprio Windows seguram arquivos por um instante depois que o programa fecha.
  static void Insistir(Action a) { for (int i = 0; ; i++) try { a(); return; } catch (Exception e) { if (i >= 12 || !(e is IOException || e is UnauthorizedAccessException)) throw; Thread.Sleep(300); } }
  static void Copiar(string de, string para) {
    Directory.CreateDirectory(para);
    foreach (var f in Directory.GetFiles(de)) File.Copy(f, Path.Combine(para, Path.GetFileName(f)), false);
    foreach (var d in Directory.GetDirectories(de)) Copiar(d, Path.Combine(para, Path.GetFileName(d)));
  }
  static void Extrair(string para, Action<int> passo) {
    string raiz = Path.GetFullPath(para) + Path.DirectorySeparatorChar;
    using (var z = new ZipArchive(Pacote(), ZipArchiveMode.Read)) {
      long total = Math.Max(1, z.Entries.Sum(e => e.Length)), feito = 0;
      foreach (var e in z.Entries) {
        string f = Path.GetFullPath(Path.Combine(raiz, e.FullName));
        if (!f.StartsWith(raiz, StringComparison.OrdinalIgnoreCase)) throw new Exception("O instalador está corrompido. Baixe de novo.");
        if (e.FullName.EndsWith("/")) { Directory.CreateDirectory(f); continue; }
        Directory.CreateDirectory(Path.GetDirectoryName(f));
        var b = new byte[1 << 17]; int n;
        using (var de = e.Open()) using (var s = File.Create(f)) while ((n = de.Read(b, 0, b.Length)) > 0) { s.Write(b, 0, n); feito += n; passo((int)(90 * feito / total)); }
      }
    }
  }

  // Extrai ao lado, troca so no fim e volta atras se alguma troca falhar: a versao anterior nunca fica pela metade.
  static void Instalar(string antiga, bool naMesa, Action<int> passo) {
    string novo = destino + ".novo", velho = destino + ".antigo";
    Apagar(novo); Extrair(novo, passo);
    FecharAberto();
    Directory.CreateDirectory(destino); Insistir(() => Apagar(velho)); Directory.CreateDirectory(velho);
    var guardados = new List<string>(); var postos = new List<string>();
    try {
      foreach (string n in Nossos) {
        string nome = n;
        if (Existe(Em(nome))) { Insistir(() => Mover(Em(nome), Path.Combine(velho, nome))); guardados.Add(nome); }
        Insistir(() => Mover(Path.Combine(novo, nome), Em(nome))); postos.Add(nome);
      }
    } catch (Exception) {
      foreach (string nome in postos) try { Apagar(Em(nome)); } catch (Exception) { }
      foreach (string nome in guardados) try { Mover(Path.Combine(velho, nome), Em(nome)); } catch (Exception) { }
      throw;
    }
    foreach (string sobra in new[] { velho, novo }) try { Apagar(sobra); } catch (Exception) { }
    passo(94);
    if (antiga != null && !Directory.Exists(Em("dados"))) {
      try { Copiar(Path.Combine(antiga, "dados"), Em("dados.copia")); Directory.Move(Em("dados.copia"), Em("dados")); }
      catch (Exception) { try { Apagar(Em("dados.copia")); } catch (Exception) { } throw; }
    }
    CriarAtalho(menu, "");
    if (naMesa) CriarAtalho(mesa, "");
    if (File.Exists(Atalho(inicio))) CriarAtalho(inicio, "--segundo-plano"); // a pessoa ja usava "Iniciar com o Windows"
    using (var k = Registry.CurrentUser.CreateSubKey(chave)) {
      k.SetValue("DisplayName", Nome); k.SetValue("DisplayVersion", Versao()); k.SetValue("Publisher", Nome); k.SetValue("DisplayIcon", Em(Exe)); k.SetValue("InstallLocation", destino);
      k.SetValue("UninstallString", "\"" + Em(Remover) + "\""); k.SetValue("NoModify", 1); k.SetValue("NoRepair", 1);
      k.SetValue("EstimatedSize", (int)(new DirectoryInfo(destino).GetFiles("*", SearchOption.AllDirectories).Sum(f => f.Length) / 1024));
    }
    passo(100);
  }

  static void Desinstalar(bool comDados) {
    if (!File.Exists(Em("server.mjs")) || !File.Exists(Em(Exe))) throw new Exception("Não encontrei o programa em " + destino + ".");
    FecharAberto();
    foreach (string pasta in new[] { menu, mesa, inicio }) TirarAtalho(pasta);
    foreach (string n in Nossos.Concat(comDados ? new[] { "cache", "dados" } : new[] { "cache" })) { string nome = n; Insistir(() => Apagar(Em(nome))); }
    if (!Directory.EnumerateFileSystemEntries(destino).Any()) Directory.Delete(destino);
    Registry.CurrentUser.DeleteSubKeyTree(chave, false);
  }

  // Pasta da versao em .zip: a propria ou uma acima da escolhida, com dados dentro.
  static string PastaAntiga(string p) {
    foreach (string x in new[] { p, Path.Combine(p, Nome), Path.GetFileName(p) == "dados" ? Path.GetDirectoryName(p) : null })
      if (x != null && File.Exists(Path.Combine(x, "server.mjs")) && Directory.Exists(Path.Combine(x, "dados"))) return x;
    return null;
  }

  // ---------- janela
  class Janela : Form {
    readonly Label titulo = new Label(), texto = new Label(), aviso = new Label();
    readonly CheckBox marca = new CheckBox();
    readonly LinkLabel antiga = new LinkLabel();
    readonly Button botao = new Button();
    readonly Panel trilho = new Panel(), barra = new Panel();
    string pasta; bool pronto, ocupado; readonly bool remover;

    public Janela(bool remover) {
      this.remover = remover;
      Color fundo = ColorTranslator.FromHtml("#0E0F11"), claro = ColorTranslator.FromHtml("#F4F5F6"), fraco = ColorTranslator.FromHtml("#A8ADB5");
      SuspendLayout();
      AutoScaleDimensions = new SizeF(96, 96); AutoScaleMode = AutoScaleMode.Dpi;
      ClientSize = new Size(480, 300); Text = Nome; BackColor = fundo; ForeColor = claro; Font = new Font("Segoe UI", 10);
      FormBorderStyle = FormBorderStyle.FixedSingle; MaximizeBox = false; StartPosition = FormStartPosition.CenterScreen;
      using (var s = Assembly.GetExecutingAssembly().GetManifestResourceStream("logo.ico")) Icon = new Icon(s);
      var logo = new PictureBox { SizeMode = PictureBoxSizeMode.Zoom, Bounds = new Rectangle(32, 32, 56, 56) };
      using (var s = Assembly.GetExecutingAssembly().GetManifestResourceStream("logo.ico")) using (var i = new Icon(s, 64, 64)) logo.Image = i.ToBitmap();
      titulo.Font = new Font("Segoe UI Semibold", 18); titulo.Bounds = new Rectangle(102, 26, 360, 36);
      texto.ForeColor = fraco; texto.Bounds = new Rectangle(105, 62, 350, 44);
      marca.Bounds = new Rectangle(32, 124, 420, 26); marca.FlatStyle = FlatStyle.Standard;
      antiga.Bounds = new Rectangle(32, 156, 420, 24); antiga.LinkColor = claro; antiga.ActiveLinkColor = fraco; antiga.LinkClicked += (s, e) => Escolher();
      aviso.Bounds = new Rectangle(32, 184, 420, 42); aviso.ForeColor = fraco;
      trilho.Bounds = new Rectangle(32, 160, 416, 4); trilho.BackColor = ColorTranslator.FromHtml("#2C3036"); trilho.Visible = false;
      barra.Bounds = new Rectangle(0, 0, 0, 4); barra.BackColor = Color.White; trilho.Controls.Add(barra);
      botao.Bounds = new Rectangle(308, 236, 140, 40); botao.FlatStyle = FlatStyle.Flat; botao.FlatAppearance.BorderSize = 0; botao.BackColor = Color.White; botao.ForeColor = fundo; botao.Font = new Font("Segoe UI Semibold", 10); botao.Click += (s, e) => Clicar();
      Controls.AddRange(new Control[] { logo, titulo, texto, marca, antiga, aviso, trilho, botao });
      AcceptButton = botao;
      if (remover) {
        titulo.Text = "Desinstalar o " + Nome; texto.Text = "Remove o programa e os atalhos deste computador.";
        marca.Text = "Apagar também o meu diário e as preferências"; antiga.Visible = false; botao.Text = "Desinstalar";
      } else {
        bool atualiza = File.Exists(Em("server.mjs"));
        titulo.Text = Nome + " " + Versao(); texto.Text = atualiza ? "Atualiza a versão instalada. Seu diário e suas preferências ficam." : "Ajuda na seleção de campeões do LoL. Instala só para você, sem pedir administrador.";
        marca.Text = "Criar atalho na área de trabalho"; marca.Checked = !atualiza || File.Exists(Atalho(mesa)); botao.Text = atualiza ? "Atualizar" : "Instalar";
        antiga.Visible = !Directory.Exists(Em("dados")); antiga.Text = "Já usava a versão em .zip? Trazer o diário";
      }
      ResumeLayout(false); PerformLayout();
      FormClosing += (s, e) => { if (ocupado) e.Cancel = true; };
    }
    void Escolher() {
      using (var d = new FolderBrowserDialog { Description = "Escolha a pasta da versão antiga, onde fica a pasta \"dados\".", ShowNewFolderButton = false }) {
        if (d.ShowDialog(this) != DialogResult.OK) return;
        pasta = PastaAntiga(d.SelectedPath);
        aviso.Text = pasta != null ? "Vou copiar o diário de " + pasta : "Não achei o programa com a pasta \"dados\" ali.";
      }
    }
    void Clicar() {
      if (pronto) { if (!remover) Process.Start(new ProcessStartInfo(Em(Exe)) { WorkingDirectory = destino }); Close(); return; }
      ocupado = true; botao.Enabled = marca.Enabled = false; antiga.Visible = false; trilho.Visible = !remover; aviso.Text = remover ? "Removendo…" : "Instalando…";
      bool sim = marca.Checked; SynchronizationContext tela = SynchronizationContext.Current;
      var t = new Thread(() => {
        string erro = null; int ultimo = -1;
        try { if (remover) Desinstalar(sim); else Instalar(pasta, sim, n => { if (n != ultimo) { ultimo = n; tela.Post(_ => barra.Width = trilho.Width * n / 100, null); } }); }
        catch (Exception e) { erro = e.Message; }
        tela.Post(_ => Fim(erro), null);
      });
      t.SetApartmentState(ApartmentState.STA); t.Start(); // os atalhos usam um componente que exige STA
    }
    void Fim(string erro) {
      ocupado = false; botao.Enabled = true; trilho.Visible = false;
      if (erro != null) { marca.Enabled = true; aviso.Text = erro; botao.Text = "Tentar de novo"; return; }
      pronto = true; marca.Visible = false; aviso.Text = "";
      titulo.Text = remover ? "Removido" : "Tudo pronto";
      texto.Text = remover ? (Directory.Exists(Em("dados")) ? "O programa saiu deste computador. Seu diário e suas preferências ficaram guardados." : "O programa saiu deste computador.") : "Fica perto do relógio enquanto roda. Você também acha pelo menu Iniciar.";
      botao.Text = remover ? "Fechar" : "Abrir";
    }
  }

  static string Valor(string[] a, string nome) { int i = Array.IndexOf(a, nome); return i >= 0 && i + 1 < a.Length ? a[i + 1] : null; }

  // --silencioso instala ou remove sem janela; --teste <pasta> usa so aquela pasta, para testar sem mexer no que esta instalado.
  [STAThread]
  static int Main(string[] args) {
    string teste = Valor(args, "--teste"); bool remover = Pacote() == null, calado = Array.IndexOf(args, "--silencioso") >= 0;
    Locais(teste);
    if (remover) {
      string aqui = Path.GetDirectoryName(Assembly.GetExecutingAssembly().Location), de = Valor(args, "--de");
      if (de == null) {
        // Um programa aberto nao se apaga: continua por uma copia na pasta temporaria.
        string copia = Path.Combine(Path.GetTempPath(), "goofy-desinstalar-" + Guid.NewGuid().ToString("N") + ".exe");
        File.Copy(Assembly.GetExecutingAssembly().Location, copia);
        var p = Process.Start(new ProcessStartInfo(copia, "--de \"" + aqui + "\"" + (teste != null ? " --teste \"" + teste + "\"" : "") + (calado ? " --silencioso" : "")) { UseShellExecute = false, WorkingDirectory = Path.GetTempPath() });
        return p == null ? 1 : 0;
      }
      destino = de;
    }
    if (calado) {
      try { if (remover) Desinstalar(false); else Instalar(null, true, n => { }); return 0; }
      catch (Exception e) { if (teste != null) File.WriteAllText(Path.Combine(teste, "erro.txt"), e.ToString()); return 1; }
    }
    Application.EnableVisualStyles(); Application.SetCompatibleTextRenderingDefault(false);
    Application.Run(new Janela(remover));
    return 0;
  }
}
