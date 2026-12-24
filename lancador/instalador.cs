// Instala o programa só para este usuário, sem pedir administrador: copia os arquivos, cria os atalhos e aparece em "Aplicativos instalados".
// Rodar de novo atualiza. As pastas dados/ (diário e preferências) e cache/ nunca são trocadas.
// O mesmo código, compilado sem o pacote dentro, vira o desinstalar.exe.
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

static class Programa
{
    const string PastaDeTeste = "--teste";
    const string PastaInstalada = "--de";
    const string SemJanela = "--silencioso";

    // --silencioso instala ou remove sem janela; --teste <pasta> usa só aquela pasta, para testar sem mexer no que está instalado.
    [STAThread]
    static int Main(string[] argumentos)
    {
        string teste = LerOpcao(argumentos, PastaDeTeste);
        bool semJanela = Array.IndexOf(argumentos, SemJanela) >= 0;
        bool remover = !Pacote.Existe;
        Locais.Definir(teste);
        if (remover)
        {
            string instalada = LerOpcao(argumentos, PastaInstalada);
            if (instalada == null) return ContinuarPorUmaCopia(teste, semJanela);
            Locais.Destino = instalada;
        }
        if (semJanela) return ExecutarSemJanela(remover, teste);

        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        Application.Run(new Janela(remover));
        return 0;
    }

    static string LerOpcao(string[] argumentos, string nome)
    {
        int posicao = Array.IndexOf(argumentos, nome);
        return posicao >= 0 && posicao + 1 < argumentos.Length ? argumentos[posicao + 1] : null;
    }

    // Um programa aberto não se apaga: o desinstalador continua por uma cópia na pasta temporária.
    static int ContinuarPorUmaCopia(string teste, bool semJanela)
    {
        string original = Assembly.GetExecutingAssembly().Location;
        string temporaria = Path.GetTempPath();
        string copia = Path.Combine(temporaria, "goofy-desinstalar-" + Guid.NewGuid().ToString("N") + ".exe");
        File.Copy(original, copia);

        string opcoes = PastaInstalada + " " + EntreAspas(Path.GetDirectoryName(original));
        if (teste != null) opcoes += " " + PastaDeTeste + " " + EntreAspas(teste);
        if (semJanela) opcoes += " " + SemJanela;
        Process processo = Process.Start(new ProcessStartInfo(copia, opcoes)
        {
            UseShellExecute = false,
            WorkingDirectory = temporaria
        });
        return processo == null ? 1 : 0;
    }

    static string EntreAspas(string texto)
    {
        return "\"" + texto + "\"";
    }

    static int ExecutarSemJanela(bool remover, string teste)
    {
        try
        {
            if (remover) Desinstalacao.Executar(false);
            else Instalacao.Executar(null, true, porcento => { });
            return 0;
        }
        catch (Exception erro)
        {
            if (teste != null) File.WriteAllText(Path.Combine(teste, "erro.txt"), erro.ToString());
            return 1;
        }
    }
}

// Onde o programa fica e onde aparecem os atalhos dele.
static class Locais
{
    public const string Nome = "goofy ahh lul";
    public const string Exe = Nome + ".exe";
    public const string Desinstalador = "desinstalar.exe";
    public const string Servidor = "server.mjs";
    public const string Dados = "dados";
    public const string Cache = "cache";
    // Tudo que o instalador cria na pasta. A remoção só toca nestes nomes.
    public static readonly string[] ArquivosDoPrograma =
    {
        "node", "lib", "public", Servidor, "package.json", "LEIA-ME.txt", Exe, Desinstalador
    };

    public static string Destino;
    public static string MenuIniciar;
    public static string AreaDeTrabalho;
    public static string InicioDoWindows;
    public static string ChaveDoRegistro;

    public static void Definir(string teste)
    {
        string programas = Path.Combine(PastaDoSistema(Environment.SpecialFolder.LocalApplicationData), "Programs", Nome);
        Destino = teste != null ? Path.Combine(teste, "app") : programas;
        MenuIniciar = teste != null ? Path.Combine(teste, "menu") : PastaDoSistema(Environment.SpecialFolder.Programs);
        AreaDeTrabalho = teste != null ? Path.Combine(teste, "mesa") : PastaDoSistema(Environment.SpecialFolder.DesktopDirectory);
        InicioDoWindows = teste != null ? Path.Combine(teste, "inicio") : PastaDoSistema(Environment.SpecialFolder.Startup);
        ChaveDoRegistro = @"Software\Microsoft\Windows\CurrentVersion\Uninstall\goofy-ahh-lul" + (teste != null ? "-teste" : "");
    }

    static string PastaDoSistema(Environment.SpecialFolder pasta)
    {
        return Environment.GetFolderPath(pasta);
    }

    public static string NoDestino(string nome)
    {
        return Path.Combine(Destino, nome);
    }

    // Pasta da versão em .zip: a própria ou uma acima da escolhida, com dados dentro.
    public static string AcharVersaoEmZip(string escolhida)
    {
        string acima = Path.GetFileName(escolhida) == Dados ? Path.GetDirectoryName(escolhida) : null;
        return new[] { escolhida, Path.Combine(escolhida, Nome), acima }.FirstOrDefault(TemProgramaComDados);
    }

    static bool TemProgramaComDados(string pasta)
    {
        return pasta != null && File.Exists(Path.Combine(pasta, Servidor)) && Directory.Exists(Path.Combine(pasta, Dados));
    }
}

// O programa compactado que vai dentro do instalador. No desinstalador ele não existe.
static class Pacote
{
    const int TamanhoDoBloco = 128 * 1024;
    const int ParteDoProgresso = 90; // a extração ocupa até 90% da barra

    public static bool Existe
    {
        get { return Abrir() != null; }
    }

    public static string Versao
    {
        get
        {
            Version versao = Assembly.GetExecutingAssembly().GetName().Version;
            return versao.Major + "." + versao.Minor + "." + versao.Build;
        }
    }

    static Stream Abrir()
    {
        return Assembly.GetExecutingAssembly().GetManifestResourceStream("programa.zip");
    }

    public static void Extrair(string pasta, Action<int> informarProgresso)
    {
        string raiz = Path.GetFullPath(pasta) + Path.DirectorySeparatorChar;
        using (var zip = new ZipArchive(Abrir(), ZipArchiveMode.Read))
        {
            long total = Math.Max(1, zip.Entries.Sum(entrada => entrada.Length));
            long extraidos = 0;
            foreach (ZipArchiveEntry entrada in zip.Entries)
            {
                string arquivo = Path.GetFullPath(Path.Combine(raiz, entrada.FullName));
                if (!arquivo.StartsWith(raiz, StringComparison.OrdinalIgnoreCase))
                {
                    throw new Exception("O instalador está corrompido. Baixe de novo.");
                }
                if (entrada.FullName.EndsWith("/"))
                {
                    Directory.CreateDirectory(arquivo);
                    continue;
                }
                Directory.CreateDirectory(Path.GetDirectoryName(arquivo));
                ExtrairArquivo(entrada, arquivo, bytes =>
                {
                    extraidos += bytes;
                    informarProgresso((int)(ParteDoProgresso * extraidos / total));
                });
            }
        }
    }

    static void ExtrairArquivo(ZipArchiveEntry entrada, string arquivo, Action<int> aoGravar)
    {
        var bloco = new byte[TamanhoDoBloco];
        using (Stream origem = entrada.Open())
        using (FileStream destino = File.Create(arquivo))
        {
            int lidos;
            while ((lidos = origem.Read(bloco, 0, bloco.Length)) > 0)
            {
                destino.Write(bloco, 0, lidos);
                aoGravar(lidos);
            }
        }
    }
}

static class Atalho
{
    public static string Em(string pasta)
    {
        return Path.Combine(pasta, Locais.Nome + ".lnk");
    }

    static dynamic Abrir(string arquivo)
    {
        dynamic shell = Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
        return shell.CreateShortcut(arquivo);
    }

    public static void Criar(string pasta, string opcoes)
    {
        Directory.CreateDirectory(pasta);
        dynamic atalho = Abrir(Em(pasta));
        atalho.TargetPath = Locais.NoDestino(Locais.Exe);
        atalho.Arguments = opcoes;
        atalho.WorkingDirectory = Locais.Destino;
        atalho.Description = "Ajuda na seleção de campeões do LoL";
        atalho.Save();
    }

    // Só apaga o atalho que abre a cópia instalada; o de uma versão em .zip fica.
    public static void Tirar(string pasta)
    {
        string arquivo = Em(pasta);
        if (!File.Exists(arquivo)) return;
        string alvo = (string)Abrir(arquivo).TargetPath;
        if (string.Equals(alvo, Locais.NoDestino(Locais.Exe), StringComparison.OrdinalIgnoreCase)) File.Delete(arquivo);
    }
}

// O programa que pode estar aberto agora. Não mata processo nenhum: só pede para sair, como o botão Encerrar da tela.
static class ProgramaAberto
{
    const int TempoLimiteMs = 2500;
    const int TentativasAteFechar = 20;
    const int IntervaloMs = 250;
    const int EsperaDoIconeMs = 700;

    static string Pedir(string rota, string corpo)
    {
        string porta = Environment.GetEnvironmentVariable("PORTA") ?? "4747";
        var pedido = (HttpWebRequest)WebRequest.Create("http://127.0.0.1:" + porta + rota);
        pedido.Proxy = null;
        pedido.Timeout = TempoLimiteMs;
        if (corpo != null)
        {
            pedido.Method = "POST";
            pedido.ContentType = "application/json";
            using (var escrita = new StreamWriter(pedido.GetRequestStream())) escrita.Write(corpo);
        }
        using (WebResponse resposta = pedido.GetResponse())
        using (var leitura = new StreamReader(resposta.GetResponseStream()))
        {
            return leitura.ReadToEnd();
        }
    }

    static bool Responde()
    {
        try
        {
            string situacao = Pedir("/api/status", null);
            return situacao.Contains("\"pronto\"") && situacao.Contains("\"progresso\"");
        }
        catch (Exception)
        {
            return false;
        }
    }

    public static void Fechar()
    {
        if (!Responde()) return;
        try
        {
            Pedir("/api/encerrar", "{}");
        }
        catch (Exception) { }
        for (int tentativa = 0; tentativa < TentativasAteFechar && Responde(); tentativa++) Thread.Sleep(IntervaloMs);
        if (Responde())
        {
            throw new Exception("O programa está aberto e não fechou. Encerre pelo ícone perto do relógio e tente de novo.");
        }
        Thread.Sleep(EsperaDoIconeMs); // o ícone perto do relógio sai logo depois do servidor
    }
}

// Arquivos e pastas tratados do mesmo jeito.
static class Disco
{
    const int Tentativas = 12;
    const int IntervaloMs = 300;

    public static bool Existe(string caminho)
    {
        return File.Exists(caminho) || Directory.Exists(caminho);
    }

    public static void Mover(string origem, string destino)
    {
        if (Directory.Exists(origem)) Directory.Move(origem, destino);
        else File.Move(origem, destino);
    }

    public static void Apagar(string caminho)
    {
        if (Directory.Exists(caminho)) Directory.Delete(caminho, true);
        else if (File.Exists(caminho)) File.Delete(caminho);
    }

    public static void CopiarPasta(string origem, string destino)
    {
        Directory.CreateDirectory(destino);
        foreach (string arquivo in Directory.GetFiles(origem))
        {
            File.Copy(arquivo, Path.Combine(destino, Path.GetFileName(arquivo)), false);
        }
        foreach (string pasta in Directory.GetDirectories(origem))
        {
            CopiarPasta(pasta, Path.Combine(destino, Path.GetFileName(pasta)));
        }
    }

    // Antivírus e o próprio Windows seguram arquivos por um instante depois que o programa fecha.
    public static void Insistir(Action acao)
    {
        for (int tentativa = 0; ; tentativa++)
        {
            try
            {
                acao();
                return;
            }
            catch (Exception erro)
            {
                bool arquivoPreso = erro is IOException || erro is UnauthorizedAccessException;
                if (tentativa >= Tentativas || !arquivoPreso) throw;
                Thread.Sleep(IntervaloMs);
            }
        }
    }

    // Para limpezas em que a falha não atrapalha a pessoa.
    public static void TentarUmaVez(Action acao)
    {
        try
        {
            acao();
        }
        catch (Exception) { }
    }
}

static class Instalacao
{
    // Extrai ao lado e troca só no fim: a versão anterior nunca fica pela metade.
    public static void Executar(string versaoEmZip, bool naAreaDeTrabalho, Action<int> informarProgresso)
    {
        string nova = Locais.Destino + ".novo";
        string anterior = Locais.Destino + ".antigo";
        Disco.Apagar(nova);
        Pacote.Extrair(nova, informarProgresso);
        ProgramaAberto.Fechar();
        TrocarArquivos(nova, anterior);
        Disco.TentarUmaVez(() => Disco.Apagar(anterior));
        Disco.TentarUmaVez(() => Disco.Apagar(nova));
        informarProgresso(94);

        if (versaoEmZip != null) TrazerDados(versaoEmZip);
        CriarAtalhos(naAreaDeTrabalho);
        Registrar();
        informarProgresso(100);
    }

    // Volta atrás se alguma troca falhar.
    static void TrocarArquivos(string nova, string anterior)
    {
        Directory.CreateDirectory(Locais.Destino);
        Disco.Insistir(() => Disco.Apagar(anterior));
        Directory.CreateDirectory(anterior);
        var guardados = new List<string>();
        var postos = new List<string>();
        try
        {
            foreach (string nome in Locais.ArquivosDoPrograma)
            {
                string instalado = Locais.NoDestino(nome);
                if (Disco.Existe(instalado))
                {
                    Disco.Insistir(() => Disco.Mover(instalado, Path.Combine(anterior, nome)));
                    guardados.Add(nome);
                }
                Disco.Insistir(() => Disco.Mover(Path.Combine(nova, nome), instalado));
                postos.Add(nome);
            }
        }
        catch (Exception)
        {
            foreach (string nome in postos) Disco.TentarUmaVez(() => Disco.Apagar(Locais.NoDestino(nome)));
            foreach (string nome in guardados)
            {
                Disco.TentarUmaVez(() => Disco.Mover(Path.Combine(anterior, nome), Locais.NoDestino(nome)));
            }
            throw;
        }
    }

    // Copia o diário e as preferências da versão em .zip, se ainda não houver nenhum aqui.
    static void TrazerDados(string versaoEmZip)
    {
        string dados = Locais.NoDestino(Locais.Dados);
        string copia = dados + ".copia";
        if (Directory.Exists(dados)) return;
        try
        {
            Disco.CopiarPasta(Path.Combine(versaoEmZip, Locais.Dados), copia);
            Directory.Move(copia, dados);
        }
        catch (Exception)
        {
            Disco.TentarUmaVez(() => Disco.Apagar(copia));
            throw;
        }
    }

    static void CriarAtalhos(bool naAreaDeTrabalho)
    {
        Atalho.Criar(Locais.MenuIniciar, "");
        if (naAreaDeTrabalho) Atalho.Criar(Locais.AreaDeTrabalho, "");
        bool jaIniciavaComOWindows = File.Exists(Atalho.Em(Locais.InicioDoWindows));
        if (jaIniciavaComOWindows) Atalho.Criar(Locais.InicioDoWindows, "--segundo-plano");
    }

    // É o que faz o programa aparecer em "Aplicativos instalados".
    static void Registrar()
    {
        FileInfo[] arquivos = new DirectoryInfo(Locais.Destino).GetFiles("*", SearchOption.AllDirectories);
        int tamanhoEmKb = (int)(arquivos.Sum(arquivo => arquivo.Length) / 1024);
        using (RegistryKey chave = Registry.CurrentUser.CreateSubKey(Locais.ChaveDoRegistro))
        {
            chave.SetValue("DisplayName", Locais.Nome);
            chave.SetValue("DisplayVersion", Pacote.Versao);
            chave.SetValue("Publisher", Locais.Nome);
            chave.SetValue("DisplayIcon", Locais.NoDestino(Locais.Exe));
            chave.SetValue("InstallLocation", Locais.Destino);
            chave.SetValue("UninstallString", "\"" + Locais.NoDestino(Locais.Desinstalador) + "\"");
            chave.SetValue("NoModify", 1);
            chave.SetValue("NoRepair", 1);
            chave.SetValue("EstimatedSize", tamanhoEmKb);
        }
    }
}

static class Desinstalacao
{
    public static void Executar(bool comDados)
    {
        bool instalado = File.Exists(Locais.NoDestino(Locais.Servidor)) && File.Exists(Locais.NoDestino(Locais.Exe));
        if (!instalado) throw new Exception("Não encontrei o programa em " + Locais.Destino + ".");
        ProgramaAberto.Fechar();
        foreach (string pasta in new[] { Locais.MenuIniciar, Locais.AreaDeTrabalho, Locais.InicioDoWindows }) Atalho.Tirar(pasta);

        var nomes = new List<string>(Locais.ArquivosDoPrograma) { Locais.Cache };
        if (comDados) nomes.Add(Locais.Dados);
        foreach (string nome in nomes) Disco.Insistir(() => Disco.Apagar(Locais.NoDestino(nome)));
        if (!Directory.EnumerateFileSystemEntries(Locais.Destino).Any()) Directory.Delete(Locais.Destino);
        Registry.CurrentUser.DeleteSubKeyTree(Locais.ChaveDoRegistro, false);
    }
}

// A única janela: instala, atualiza ou remove, conforme o programa e o que já existe.
class Janela : Form
{
    static readonly Color Fundo = ColorTranslator.FromHtml("#0E0F11");
    static readonly Color Claro = ColorTranslator.FromHtml("#F4F5F6");
    static readonly Color Fraco = ColorTranslator.FromHtml("#A8ADB5");
    static readonly Color CorDoTrilho = ColorTranslator.FromHtml("#2C3036");

    readonly Label titulo = new Label();
    readonly Label texto = new Label();
    readonly Label aviso = new Label();
    readonly CheckBox opcao = new CheckBox();
    readonly LinkLabel trazerDiario = new LinkLabel();
    readonly Button botao = new Button();
    readonly Panel trilho = new Panel();
    readonly Panel barra = new Panel();

    readonly bool remover;
    string versaoEmZip;
    bool pronto;
    bool ocupado;

    public Janela(bool remover)
    {
        this.remover = remover;
        SuspendLayout();
        MontarJanela();
        MontarControles();
        if (remover) EscreverRemocao();
        else EscreverInstalacao();
        ResumeLayout(false);
        PerformLayout();
        FormClosing += (origem, evento) =>
        {
            if (ocupado) evento.Cancel = true;
        };
    }

    // ---------- Aparência

    void MontarJanela()
    {
        AutoScaleDimensions = new SizeF(96, 96);
        AutoScaleMode = AutoScaleMode.Dpi;
        ClientSize = new Size(480, 300);
        Text = Locais.Nome;
        BackColor = Fundo;
        ForeColor = Claro;
        Font = new Font("Segoe UI", 10);
        FormBorderStyle = FormBorderStyle.FixedSingle;
        MaximizeBox = false;
        StartPosition = FormStartPosition.CenterScreen;
        using (Stream logo = AbrirLogo()) Icon = new Icon(logo);
    }

    static Stream AbrirLogo()
    {
        return Assembly.GetExecutingAssembly().GetManifestResourceStream("logo.ico");
    }

    void MontarControles()
    {
        var figura = new PictureBox { SizeMode = PictureBoxSizeMode.Zoom, Bounds = new Rectangle(32, 32, 56, 56) };
        using (Stream logo = AbrirLogo())
        using (var icone = new Icon(logo, 64, 64))
        {
            figura.Image = icone.ToBitmap();
        }

        titulo.Font = new Font("Segoe UI Semibold", 18);
        titulo.Bounds = new Rectangle(102, 26, 360, 36);
        texto.ForeColor = Fraco;
        texto.Bounds = new Rectangle(105, 62, 350, 44);
        opcao.Bounds = new Rectangle(32, 124, 420, 26);
        opcao.FlatStyle = FlatStyle.Standard;

        trazerDiario.Bounds = new Rectangle(32, 156, 420, 24);
        trazerDiario.LinkColor = Claro;
        trazerDiario.ActiveLinkColor = Fraco;
        trazerDiario.LinkClicked += (origem, evento) => EscolherVersaoEmZip();

        aviso.Bounds = new Rectangle(32, 184, 420, 42);
        aviso.ForeColor = Fraco;
        trilho.Bounds = new Rectangle(32, 160, 416, 4);
        trilho.BackColor = CorDoTrilho;
        trilho.Visible = false;
        barra.Bounds = new Rectangle(0, 0, 0, 4);
        barra.BackColor = Color.White;
        trilho.Controls.Add(barra);

        botao.Bounds = new Rectangle(308, 236, 140, 40);
        botao.FlatStyle = FlatStyle.Flat;
        botao.FlatAppearance.BorderSize = 0;
        botao.BackColor = Color.White;
        botao.ForeColor = Fundo;
        botao.Font = new Font("Segoe UI Semibold", 10);
        botao.Click += (origem, evento) => AoClicar();

        Controls.AddRange(new Control[] { figura, titulo, texto, opcao, trazerDiario, aviso, trilho, botao });
        AcceptButton = botao;
    }

    void EscreverRemocao()
    {
        titulo.Text = "Desinstalar o " + Locais.Nome;
        texto.Text = "Remove o programa e os atalhos deste computador.";
        opcao.Text = "Apagar também o meu diário e as preferências";
        trazerDiario.Visible = false;
        botao.Text = "Desinstalar";
    }

    void EscreverInstalacao()
    {
        bool atualiza = File.Exists(Locais.NoDestino(Locais.Servidor));
        titulo.Text = Locais.Nome + " " + Pacote.Versao;
        texto.Text = atualiza
            ? "Atualiza a versão instalada. Seu diário e suas preferências ficam."
            : "Ajuda na seleção de campeões do LoL. Instala só para você, sem pedir administrador.";
        opcao.Text = "Criar atalho na área de trabalho";
        opcao.Checked = !atualiza || File.Exists(Atalho.Em(Locais.AreaDeTrabalho));
        botao.Text = atualiza ? "Atualizar" : "Instalar";
        trazerDiario.Visible = !Directory.Exists(Locais.NoDestino(Locais.Dados));
        trazerDiario.Text = "Já usava a versão em .zip? Trazer o diário";
    }

    // ---------- Ações

    void EscolherVersaoEmZip()
    {
        using (var dialogo = new FolderBrowserDialog())
        {
            dialogo.Description = "Escolha a pasta da versão antiga, onde fica a pasta \"dados\".";
            dialogo.ShowNewFolderButton = false;
            if (dialogo.ShowDialog(this) != DialogResult.OK) return;
            versaoEmZip = Locais.AcharVersaoEmZip(dialogo.SelectedPath);
            aviso.Text = versaoEmZip != null
                ? "Vou copiar o diário de " + versaoEmZip
                : "Não achei o programa com a pasta \"dados\" ali.";
        }
    }

    void AoClicar()
    {
        if (pronto) Concluir();
        else Comecar();
    }

    void Concluir()
    {
        if (!remover)
        {
            Process.Start(new ProcessStartInfo(Locais.NoDestino(Locais.Exe)) { WorkingDirectory = Locais.Destino });
        }
        Close();
    }

    void Comecar()
    {
        ocupado = true;
        botao.Enabled = false;
        opcao.Enabled = false;
        trazerDiario.Visible = false;
        trilho.Visible = !remover;
        aviso.Text = remover ? "Removendo…" : "Instalando…";

        bool opcaoMarcada = opcao.Checked;
        SynchronizationContext tela = SynchronizationContext.Current;
        var trabalho = new Thread(() =>
        {
            string mensagemDeErro = null;
            try
            {
                if (remover) Desinstalacao.Executar(opcaoMarcada);
                else Instalacao.Executar(versaoEmZip, opcaoMarcada, CriarProgresso(tela));
            }
            catch (Exception erro)
            {
                mensagemDeErro = erro.Message;
            }
            tela.Post(estado => Terminar(mensagemDeErro), null);
        });
        trabalho.SetApartmentState(ApartmentState.STA); // os atalhos usam um componente que exige STA
        trabalho.Start();
    }

    // Só redesenha a barra quando a porcentagem muda.
    Action<int> CriarProgresso(SynchronizationContext tela)
    {
        int ultimo = -1;
        return porcento =>
        {
            if (porcento == ultimo) return;
            ultimo = porcento;
            tela.Post(estado => barra.Width = trilho.Width * porcento / 100, null);
        };
    }

    void Terminar(string mensagemDeErro)
    {
        ocupado = false;
        botao.Enabled = true;
        trilho.Visible = false;
        if (mensagemDeErro != null)
        {
            opcao.Enabled = true;
            aviso.Text = mensagemDeErro;
            botao.Text = "Tentar de novo";
            return;
        }
        pronto = true;
        opcao.Visible = false;
        aviso.Text = "";
        titulo.Text = remover ? "Removido" : "Tudo pronto";
        texto.Text = TextoFinal();
        botao.Text = remover ? "Fechar" : "Abrir";
    }

    string TextoFinal()
    {
        if (!remover) return "Fica perto do relógio enquanto roda. Você também acha pelo menu Iniciar.";
        string removido = "O programa saiu deste computador.";
        bool dadosFicaram = Directory.Exists(Locais.NoDestino(Locais.Dados));
        return dadosFicaram ? removido + " Seu diário e suas preferências ficaram guardados." : removido;
    }
}
