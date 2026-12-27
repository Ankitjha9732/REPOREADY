import { GitHubService } from './githubService.js';

const ALL_PATTERNS = [
  { tech: 'HTML', category: 'language', filePatterns: ['.html', '.htm'], contentPatterns: ['<!DOCTYPE html>', '<html'] },
  { tech: 'CSS', category: 'language', filePatterns: ['.css', '.scss', '.sass', '.less'], contentPatterns: [] },
  { tech: 'TypeScript', category: 'language', filePatterns: ['.ts', '.tsx'], contentPatterns: [] },
  { tech: 'JavaScript', category: 'language', filePatterns: ['.js', '.jsx', '.mjs', '.cjs'], contentPatterns: ['package.json'] },
  { tech: 'Python', category: 'language', filePatterns: ['.py'], contentPatterns: ['requirements.txt', 'pyproject.toml', 'setup.py'] },
  { tech: 'Go', category: 'language', filePatterns: ['.go'], contentPatterns: ['go.mod'] },
  { tech: 'Rust', category: 'language', filePatterns: ['.rs'], contentPatterns: ['Cargo.toml'] },
  { tech: 'Java', category: 'language', filePatterns: ['.java'], contentPatterns: ['pom.xml', 'build.gradle'] },
  { tech: 'Ruby', category: 'language', filePatterns: ['.rb'], contentPatterns: ['Gemfile'] },
  { tech: 'PHP', category: 'language', filePatterns: ['.php'], contentPatterns: ['composer.json'] },
  { tech: 'C#', category: 'language', filePatterns: ['.cs'], contentPatterns: ['.csproj'] },
  { tech: 'React', category: 'framework', filePatterns: ['.jsx', '.tsx'], contentPatterns: ['"react"'] },
  { tech: 'Next.js', category: 'framework', filePatterns: [], contentPatterns: ['"next"', 'next.config'] },
  { tech: 'Vue', category: 'framework', filePatterns: ['.vue'], contentPatterns: ['"vue"'] },
  { tech: 'Angular', category: 'framework', filePatterns: [], contentPatterns: ['"@angular/core"', 'angular.json'] },
  { tech: 'Svelte', category: 'framework', filePatterns: ['.svelte'], contentPatterns: ['"svelte"'] },
  { tech: 'Express.js', category: 'framework', filePatterns: [], contentPatterns: ['"express"'] },
  { tech: 'NestJS', category: 'framework', filePatterns: [], contentPatterns: ['"@nestjs/core"'] },
  { tech: 'Fastify', category: 'framework', filePatterns: [], contentPatterns: ['"fastify"'] },
  { tech: 'Django', category: 'framework', filePatterns: [], contentPatterns: ['"django"'] },
  { tech: 'Flask', category: 'framework', filePatterns: [], contentPatterns: ['"flask"'] },
  { tech: 'Rails', category: 'framework', filePatterns: [], contentPatterns: ['"rails"'] },
  { tech: 'Laravel', category: 'framework', filePatterns: [], contentPatterns: ['"laravel/framework"'] },
  { tech: 'MongoDB', category: 'database', filePatterns: [], contentPatterns: ['"mongoose"', '"mongodb"'] },
  { tech: 'PostgreSQL', category: 'database', filePatterns: [], contentPatterns: ['"pg"', 'postgresql', '"prisma"'] },
  { tech: 'MySQL', category: 'database', filePatterns: [], contentPatterns: ['"mysql2"', '"knex"'] },
  { tech: 'Redis', category: 'database', filePatterns: [], contentPatterns: ['"redis"', '"ioredis"'] },
  { tech: 'Prisma', category: 'database', filePatterns: ['prisma/schema.prisma'], contentPatterns: ['"@prisma/client"'] },
  { tech: 'SQLite', category: 'database', filePatterns: [], contentPatterns: ['"better-sqlite3"', '"sqlite3"'] },
  { tech: 'Docker', category: 'tool', filePatterns: ['Dockerfile', 'docker-compose.yml', 'docker-compose.yaml'], contentPatterns: [] },
  { tech: 'Vite', category: 'tool', filePatterns: [], contentPatterns: ['"vite"'] },
  { tech: 'Webpack', category: 'tool', filePatterns: ['webpack.config.js', 'webpack.config.ts'], contentPatterns: ['"webpack"'] },
  { tech: 'Tailwind CSS', category: 'tool', filePatterns: [], contentPatterns: ['"tailwindcss"', '@tailwindcss'] },
  { tech: 'GitHub Actions', category: 'tool', filePatterns: [], contentPatterns: ['.github/workflows'] },
  { tech: 'Jest', category: 'tool', filePatterns: [], contentPatterns: ['"jest"'] },
  { tech: 'Vitest', category: 'tool', filePatterns: [], contentPatterns: ['"vitest"'] },
  { tech: 'ESLint', category: 'tool', filePatterns: ['.eslintrc'], contentPatterns: ['"eslint"'] },
  { tech: 'Prettier', category: 'tool', filePatterns: ['.prettierrc'], contentPatterns: ['"prettier"'] },
];

const IMPORTANT_CONFIGS = {
  'package.json': 'Node.js project configuration',
  'tsconfig.json': 'TypeScript configuration',
  'vite.config.ts': 'Vite build configuration',
  'vite.config.js': 'Vite build configuration',
  'next.config.js': 'Next.js configuration',
  'next.config.ts': 'Next.js configuration',
  'docker-compose.yml': 'Docker services configuration',
  'docker-compose.yaml': 'Docker services configuration',
  'Dockerfile': 'Container build definition',
  'requirements.txt': 'Python dependencies',
  'pyproject.toml': 'Python project configuration',
  'Cargo.toml': 'Rust project configuration',
  'go.mod': 'Go module definition',
  'pom.xml': 'Java Maven configuration',
  'Gemfile': 'Ruby dependencies',
  'composer.json': 'PHP dependencies',
  'angular.json': 'Angular configuration',
  'tailwind.config.js': 'Tailwind CSS configuration',
  'tailwind.config.ts': 'Tailwind CSS configuration',
  'prisma/schema.prisma': 'Prisma database schema',
};

export class AnalysisService {
  static async analyzeRepository(accessToken, repoFullName, onProgress) {
    const progress = typeof onProgress === 'function' ? onProgress : () => {};
    const { importantFiles, allFilePaths, filesAnalyzed, filesSkipped } =
      await GitHubService.getFilteredTree(accessToken, repoFullName);
    progress('fetching', 25, { fetching: 'completed', analyzing: 'processing' });

    const contentsToFetch = this.prioritizeFiles(allFilePaths, importantFiles);

    const fileContents = await GitHubService.getFileContents(
      accessToken,
      repoFullName,
      contentsToFetch
    );
    progress('analyzing', 45, { fetching: 'completed', analyzing: 'processing' });

    const { getAIService } = await import('./ai/aiService.js');
    const aiService = getAIService();

    let aiReport = null;
    try {
      progress('generating_interview', 65, {
        fetching: 'completed',
        analyzing: 'completed',
        generating_interview: 'processing',
      });
      aiReport = await aiService.generateAnalysis(repoFullName, allFilePaths, fileContents);
    } catch (aiErr) {
      console.warn('[AnalysisService] AI analysis failed, using local analysis:', aiErr);
    }

    if (aiReport) {
      const result = this.buildResultFromAI(allFilePaths, fileContents, aiReport);
      progress('calculating_score', 85, {
        fetching: 'completed',
        analyzing: 'completed',
        generating_interview: 'completed',
        calculating_score: 'processing',
      });
      return {
        ...result,
        metadata: {
          filesAnalyzed,
          filesSkipped,
          importantFilesCount: importantFiles.length,
        },
      };
    }

    const technologies = this.detectTechnologies(allFilePaths, fileContents);
    const dependencies = this.extractDependencies(fileContents, allFilePaths);
    const architecture = this.determineArchitecture(allFilePaths, fileContents);
    const dataFlows = this.inferDataFlows(allFilePaths, fileContents);
    const knowledgeMap = this.buildKnowledgeMap(allFilePaths, technologies);
    const risks = this.identifyRisks(allFilePaths, fileContents, dependencies);
    const knowledgeGaps = this.suggestKnowledgeGaps(technologies, architecture);
    const important = this.identifyImportantFiles(allFilePaths);
    const attackPoints = this.generateAttackPoints(technologies, architecture, dependencies);
    const readinessScore = this.calculateReadinessScore(allFilePaths, fileContents, technologies, dependencies, architecture);
    progress('calculating_score', 85, {
      fetching: 'completed',
      analyzing: 'completed',
      generating_interview: aiReport ? 'completed' : 'empty',
      calculating_score: 'processing',
    });

    return {
      technologies,
      dependencies,
      architecture,
      dataFlows,
      knowledgeMap,
      risks,
      knowledgeGaps,
      importantFiles: important,
      attackPoints,
      readinessScore,
      metadata: {
        filesAnalyzed,
        filesSkipped,
        importantFilesCount: importantFiles.length,
      },
    };
  }

  static prioritizeFiles(filePaths, importantFiles) {
    const sourceDirs = [
      'src/', 'app/', 'routes/', 'controllers/', 'models/', 'components/',
      'services/', 'lib/', 'utils/', 'pages/', 'views/', 'middleware/', 'hooks/',
      'types/', 'schemas/', 'migrations/', 'seeds/', 'tests/', '__tests__/',
    ];
    const sourceExts = /\.(ts|tsx|js|jsx|py|go|rb|java|cs|php|prisma|sql|graphql|gql|html|css|scss|vue|svelte)$/;
    const maxFetch = 120;

    const sourceFiles = filePaths.filter(
      (p) =>
        sourceDirs.some((d) => p.startsWith(d)) &&
        sourceExts.test(p) &&
        !p.endsWith('.test.ts') &&
        !p.endsWith('.spec.ts') &&
        !p.endsWith('.test.js') &&
        !p.endsWith('.spec.js')
    );

    const prioritized = [
      ...new Set([...importantFiles, ...sourceFiles]),
    ];

    prioritized.sort((a, b) => {
      const aIsEntry = /(^|\/)(index|main|app|server)\.(ts|tsx|js|jsx|py|go)$/.test(a);
      const bIsEntry = /(^|\/)(index|main|app|server)\.(ts|tsx|js|jsx|py|go)$/.test(b);
      if (aIsEntry && !bIsEntry) return -1;
      if (bIsEntry && !aIsEntry) return 1;
      return a.localeCompare(b);
    });

    return prioritized.slice(0, maxFetch);
  }

  /**
   * Build AnalysisResult from AI report + local analysis.
   * CRITICAL: Uses AI techStack when available, merges with local detection.
   * Never discards AI data in favor of local heuristics.
   */
  static buildResultFromAI(filePaths, fileContents, aiReport) {
    // Run local detection as baseline
    const localTechs = this.detectTechnologies(filePaths, fileContents);
    const localDeps = this.extractDependencies(fileContents, filePaths);
    const architecture = this.determineArchitecture(filePaths, fileContents);
    const dataFlows = this.inferDataFlows(filePaths, fileContents);
    const knowledgeMap = this.buildKnowledgeMap(filePaths, localTechs);
    const risks = this.identifyRisks(filePaths, fileContents, localDeps);

    // MERGE technologies: AI techStack + local detection
    // AI techStack takes priority; local fills in anything AI missed
    const technologies = this.mergeTechnologies(localTechs, aiReport.techStack);

    // MERGE dependencies: combine normalized local declarations with AI names.
    const aiDependencies =
      Array.isArray(aiReport.dependencies)
        ? aiReport.dependencies
        : [];
    const dependencies = this.mergeDependencies(localDeps, aiDependencies);

    const knowledgeGaps = aiReport.knowledgeGaps && aiReport.knowledgeGaps.length > 0
      ? aiReport.knowledgeGaps
      : this.suggestKnowledgeGaps(technologies, architecture);

    const importantFiles =
      aiReport.importantFiles && aiReport.importantFiles.length > 0
        ? aiReport.importantFiles
        : this.identifyImportantFiles(filePaths);

    const attackPoints =
      aiReport.attackPoints && aiReport.attackPoints.length > 0
        ? aiReport.attackPoints
        : this.generateAttackPoints(technologies, architecture, localDeps);

    const readinessScore =
      aiReport.readinessScore !== undefined && aiReport.readinessScore !== null
        ? aiReport.readinessScore
        : this.calculateReadinessScore(filePaths, fileContents, technologies, localDeps, architecture);

    return {
      technologies,
      dependencies,
      architecture,
      dataFlows,
      knowledgeMap,
      risks,
      knowledgeGaps,
      importantFiles,
      attackPoints,
      readinessScore,
      aiReport,
    };
  }

  static mergeDependencies(localDependencies, aiDependencies) {
    const merged = new Map();

    for (const dependency of Array.isArray(localDependencies) ? localDependencies : []) {
      if (!dependency || typeof dependency !== 'object') continue;
      const name = String(dependency.name || '').trim().toLowerCase().replace(/^['"]|['"]$/g, '');
      if (!name) continue;
      merged.set(name, {
        name,
        version: dependency.version ? String(dependency.version) : '',
        type: dependency.type || 'production',
        category: dependency.category || 'unknown',
      });
    }

    for (const dependency of Array.isArray(aiDependencies) ? aiDependencies : []) {
      let name = '';
      let version = '';
      let type = 'production';
      let category = 'ai';

      if (typeof dependency === 'string') {
        name = dependency.trim();
      } else if (dependency && typeof dependency === 'object') {
        name = String(dependency.name || '').trim();
        version = dependency.version ? String(dependency.version) : '';
        type = dependency.type || 'production';
        category = dependency.category || 'ai';
      }

      name = name.toLowerCase().replace(/^['"]|['"]$/g, '');
      if (!name) continue;

      const existing = merged.get(name);
      if (existing) {
        if (!existing.version && version) existing.version = version;
        if (existing.type === 'production' && type === 'development') existing.type = 'production';
      } else {
        merged.set(name, { name, version, type, category });
      }
    }

    return Array.from(merged.values()).sort((a, b) => a.name.localeCompare(b.name));
  }

  /**
   * Merge local detection with AI-reported tech stack.
   * AI names are normalized to match local names.
   * Local detection provides evidence/confidence; AI provides accurate identification.
   */
  static mergeTechnologies(localTechs, aiTechStack) {
    const merged = new Map();

    // Start with local detections (they have evidence/confidence)
    for (const tech of localTechs) {
      merged.set(tech.name.toLowerCase(), tech);
    }

    // Add AI-reported technologies that weren't detected locally
    const normalizedName = {
      'html5': 'HTML', 'html': 'HTML',
      'css3': 'CSS', 'css': 'CSS', 'scss': 'CSS', 'sass': 'CSS', 'less': 'CSS',
      'typescript': 'TypeScript', 'ts': 'TypeScript',
      'javascript': 'JavaScript', 'js': 'JavaScript',
      'python': 'Python', 'py': 'Python',
      'react.js': 'React', 'reactjs': 'React', 'react': 'React',
      'next.js': 'Next.js', 'nextjs': 'Next.js', 'next': 'Next.js',
      'vue.js': 'Vue', 'vuejs': 'Vue', 'vue': 'Vue',
      'angular.js': 'Angular', 'angularjs': 'Angular', 'angular': 'Angular',
      'svelte': 'Svelte',
      'express': 'Express.js', 'express.js': 'Express.js', 'expressjs': 'Express.js',
      'nestjs': 'NestJS', 'nest.js': 'NestJS',
      'fastify': 'Fastify',
      'django': 'Django',
      'flask': 'Flask',
      'rails': 'Rails', 'ruby on rails': 'Rails',
      'laravel': 'Laravel',
      'mongodb': 'MongoDB', 'mongo': 'MongoDB',
      'postgresql': 'PostgreSQL', 'postgres': 'PostgreSQL', 'pg': 'PostgreSQL',
      'mysql': 'MySQL',
      'redis': 'Redis',
      'prisma': 'Prisma',
      'sqlite': 'SQLite',
      'docker': 'Docker',
      'vite': 'Vite',
      'webpack': 'Webpack',
      'tailwind': 'Tailwind CSS', 'tailwindcss': 'Tailwind CSS', 'tailwind css': 'Tailwind CSS',
      'github actions': 'GitHub Actions', 'ci/cd': 'GitHub Actions',
      'jest': 'Jest',
      'vitest': 'Vitest',
      'eslint': 'ESLint',
      'prettier': 'Prettier',
      'go': 'Go', 'golang': 'Go',
      'rust': 'Rust',
      'java': 'Java',
      'ruby': 'Ruby',
      'php': 'PHP',
      'c#': 'C#', 'csharp': 'C#', '.net': 'C#',
    };

    for (const name of aiTechStack) {
      const normalized = normalizedName[name.toLowerCase()] || name;
      if (!merged.has(normalized.toLowerCase())) {
        merged.set(normalized.toLowerCase(), {
          name: normalized,
          evidence: [`AI detected: ${name}`],
          confidence: 'high',
          category: this.guessCategory(normalized),
        });
      }
    }

    return Array.from(merged.values());
  }

  static guessCategory(name) {
    const lower = name.toLowerCase();
    if (['html', 'css', 'typescript', 'javascript', 'python', 'go', 'rust', 'java', 'ruby', 'php', 'c#'].includes(lower)) return 'language';
    if (['react', 'next.js', 'vue', 'angular', 'svelte', 'express.js', 'nestjs', 'fastify', 'django', 'flask', 'rails', 'laravel'].includes(lower)) return 'framework';
    if (['mongodb', 'postgresql', 'mysql', 'redis', 'prisma', 'sqlite'].includes(lower)) return 'database';
    return 'tool';
  }

  /**
   * Detect technologies from file paths and content patterns.
   * For file-pattern matching, require at least one actual file with that extension
   * in the repository (not just a pattern match on a config reference).
   */
  static detectTechnologies(filePaths, fileContents) {
    const detected = new Map();
    const allContent = Array.from(fileContents.values()).join('\n');

    for (const pattern of ALL_PATTERNS) {
      let matched = false;
      const evidence = [];

      for (const fp of pattern.filePatterns) {
        if (filePaths.some((p) => p.endsWith(fp) || p.includes(fp))) {
          matched = true;
          evidence.push(`file: ${fp}`);
        }
      }

      for (const cp of pattern.contentPatterns) {
        if (allContent.includes(cp)) {
          matched = true;
          evidence.push(`content: ${cp}`);
        }
        if (filePaths.some((p) => p.includes(cp))) {
          matched = true;
          evidence.push(`path: ${cp}`);
        }
      }

      if (matched && !detected.has(pattern.tech)) {
        const confidence = evidence.length >= 2 ? 'high' : evidence.length === 1 ? 'medium' : 'low';
        detected.set(pattern.tech, {
          name: pattern.tech,
          evidence,
          confidence,
          category: pattern.category,
        });
      }
    }

    return Array.from(detected.values());
  }

  /**
   * Extract dependencies from package.json, requirements.txt, go.mod, etc.
   * Searches both root and subdirectory package.json files.
   */
  static extractDependencies(fileContents, allFilePaths) {
    const deps = [];
    const seen = new Set();

    // Look for package.json at root and in subdirectories
    const packageJsonPaths = ['package.json'];
    if (allFilePaths) {
      for (const p of allFilePaths) {
        if (p.endsWith('/package.json') && !packageJsonPaths.includes(p)) {
          packageJsonPaths.push(p);
        }
      }
    }

    for (const pjPath of packageJsonPaths) {
      const packageJson = fileContents.get(pjPath);
      if (packageJson) {
        try {
          const pkg = JSON.parse(packageJson);
          const addDeps = (obj, type) => {
            if (obj && typeof obj === 'object') {
              for (const [name, version] of Object.entries(obj)) {
                if (!seen.has(name)) {
                  seen.add(name);
                  deps.push({ name, version: String(version), type, category: 'npm' });
                }
              }
            }
          };
          addDeps(pkg.dependencies, 'production');
          addDeps(pkg.devDependencies, 'development');
        } catch { /* ignore parse errors */ }
      }
    }

    const requirements = fileContents.get('requirements.txt');
    if (requirements) {
      for (const line of requirements.split('\n')) {
        const trimmed = line.trim();
        if (trimmed && !trimmed.startsWith('#')) {
          const parts = trimmed.split(/[=<>!~]/);
          const name = parts[0]?.trim();
          if (name && !seen.has(name)) {
            seen.add(name);
            deps.push({ name, version: trimmed, type: 'production', category: 'pip' });
          }
        }
      }
    }

    const goMod = fileContents.get('go.mod');
    if (goMod) {
      const requireBlock = goMod.match(/require\s*\n([\s\S]*?)\)/);
      if (requireBlock?.[1]) {
        for (const line of requireBlock[1].split('\n')) {
          const parts = line.trim().split(/\s+/);
          if (parts.length >= 2 && parts[0] && parts[1] && !seen.has(parts[0])) {
            seen.add(parts[0]);
            deps.push({ name: parts[0], version: parts[1], type: 'production', category: 'go' });
          }
        }
      }
    }

    return deps;
  }

  static determineArchitecture(filePaths, fileContents) {
    const hasFrontend = filePaths.some((p) => /\.(jsx|tsx|vue|svelte|html|css|scss)$/.test(p));
    const hasBackend = filePaths.some((p) =>
      p.includes('server') || p.includes('api') || p.includes('backend') || p.includes('controller') || p.includes('route')
    );
    const hasDatabase = Array.from(fileContents.values()).some((c) =>
      /mongoose|prisma|sequelize|typeorm|knex|pg|mysql|redis/i.test(c)
    );
    const hasAuth = filePaths.some((p) => /auth|login|session|jwt|oauth|passport/i.test(p));
    const hasTests = filePaths.some((p) =>
      /\.(test|spec)\.(ts|tsx|js|jsx)$/.test(p) || p.includes('__tests__') || p.includes('test/')
    );
    const hasCI = filePaths.some((p) => p.includes('.github/workflows'));
    const hasDocker = filePaths.some((p) => p.includes('Dockerfile') || p.includes('docker-compose'));
    const hasMonorepo = filePaths.some((p) => p.includes('turbo.json') || p.includes('pnpm-workspace'));

    const layers = [];
    if (hasFrontend) layers.push('Frontend');
    if (hasBackend) layers.push('Backend');
    if (hasDatabase) layers.push('Database');
    if (hasAuth) layers.push('Authentication');
    if (hasTests) layers.push('Testing');
    if (hasCI) layers.push('CI/CD');
    if (hasDocker) layers.push('Containerization');

    const patterns = [];
    if (hasFrontend && hasBackend) patterns.push('Client-Server');
    if (hasMonorepo) patterns.push('Monorepo');
    if (hasCI) patterns.push('CI/CD Pipeline');
    if (hasDocker) patterns.push('Containerized');

    let type = 'Standard';
    if (hasFrontend && hasBackend && hasDatabase) type = 'Full-Stack';
    else if (hasFrontend && !hasBackend) type = 'Frontend SPA';
    else if (hasBackend && !hasFrontend) type = 'Backend API / Service';
    else if (hasMonorepo) type = 'Monorepo';

    const parts = [`This is a ${type} application`];
    if (layers.length > 0) parts.push(`with ${layers.join(', ')} layers`);
    if (patterns.length > 0) parts.push(`following ${patterns.join(' and ')} patterns`);

    return { type, description: parts.join('. ') + '.', layers, patterns };
  }

  static inferDataFlows(filePaths, fileContents) {
    const flows = [];
    const hasApi = filePaths.some((p) => /route|controller|api/i.test(p));
    const hasDb = Array.from(fileContents.values()).some((c) =>
      /mongoose|prisma|sequelize|typeorm|model/i.test(c)
    );
    const hasAuth = filePaths.some((p) => /auth|passport|jwt|session/i.test(p));
    const hasFrontend = filePaths.some((p) => /\.(jsx|tsx|vue|svelte)$/.test(p));

    if (hasFrontend && hasApi) {
      flows.push({ from: 'Frontend', to: 'API Layer', description: 'Client sends HTTP requests to backend API endpoints', type: 'api' });
    }
    if (hasApi && hasDb) {
      flows.push({ from: 'API Layer', to: 'Database', description: 'Backend queries database through ORM/ODM', type: 'database' });
    }
    if (hasAuth) {
      flows.push({ from: 'Client', to: 'Auth Service', description: 'User authentication and session/token management', type: 'auth' });
    }
    if (hasFrontend) {
      flows.push({ from: 'State Store', to: 'Components', description: 'Application state flows to UI components', type: 'state' });
    }

    return flows;
  }

  static buildKnowledgeMap(filePaths, technologies) {
    const map = {};

    const frontendFiles = filePaths.filter((p) => /\.(jsx|tsx|vue|svelte|css|scss|html)$/.test(p));
    if (frontendFiles.length > 0) {
      map.frontend = {
        description: 'Client-side application code',
        files: frontendFiles.slice(0, 15),
        tech: technologies.filter((t) => ['React', 'Vue', 'Angular', 'Svelte', 'Next.js'].includes(t.name)).map((t) => t.name),
      };
    }

    const backendFiles = filePaths.filter((p) =>
      /controller|route|service|middleware|server|api/i.test(p)
    );
    if (backendFiles.length > 0) {
      map.backend = {
        description: 'Server-side application logic',
        files: backendFiles.slice(0, 15),
        tech: technologies.filter((t) => ['Express.js', 'NestJS', 'Fastify', 'Django', 'Flask', 'Rails'].includes(t.name)).map((t) => t.name),
      };
    }

    const dbFiles = filePaths.filter((p) => /model|schema|migration|prisma|database/i.test(p));
    if (dbFiles.length > 0 || technologies.some((t) => t.category === 'database')) {
      map.database = {
        description: 'Data persistence layer',
        files: dbFiles.slice(0, 10),
        tech: technologies.filter((t) => t.category === 'database').map((t) => t.name),
      };
    }

    const authFiles = filePaths.filter((p) => /auth|login|session|jwt|passport|middleware/i.test(p));
    if (authFiles.length > 0) {
      map.authentication = {
        description: 'User authentication and authorization',
        files: authFiles.slice(0, 10),
        tech: [],
      };
    }

    const testFiles = filePaths.filter((p) =>
      /\.(test|spec)\.(ts|tsx|js|jsx)$/.test(p) || p.includes('__tests__')
    );
    if (testFiles.length > 0) {
      map.testing = {
        description: 'Test suite and test utilities',
        files: testFiles.slice(0, 10),
        tech: technologies.filter((t) => ['Jest', 'Vitest', 'Cypress', 'Playwright'].includes(t.name)).map((t) => t.name),
      };
    }

    const deployFiles = filePaths.filter((p) => /docker|ci|github|deploy|procfile/i.test(p));
    if (deployFiles.length > 0) {
      map.deployment = {
        description: 'Deployment and CI/CD configuration',
        files: deployFiles.slice(0, 10),
        tech: technologies.filter((t) => ['Docker', 'GitHub Actions'].includes(t.name)).map((t) => t.name),
      };
    }

    return map;
  }

  static identifyRisks(filePaths, _fileContents, dependencies) {
    const risks = [];

    const envFiles = filePaths.filter((p) => /\.env/.test(p) && !p.endsWith('.example'));
    if (envFiles.length > 0) {
      risks.push('Environment files (.env) found in repository — ensure they are gitignored');
    }

    if (dependencies.length > 50) {
      risks.push(`High dependency count (${dependencies.length}) — may indicate bundle size concerns`);
    }

    const hasTests = filePaths.some((p) => /\.(test|spec)\.(ts|tsx|js|jsx)$/.test(p));
    if (!hasTests) {
      risks.push('No test files detected — consider adding tests for critical paths');
    }

    return risks;
  }

  static suggestKnowledgeGaps(technologies, architecture) {
    const gaps = [];

    if (technologies.some((t) => ['React', 'Vue', 'Angular'].includes(t.name))) {
      gaps.push('State management approach and data flow patterns');
    }
    if (architecture.layers.includes('Authentication')) {
      gaps.push('Authentication flow: how tokens/sessions are created, validated, and refreshed');
    }
    if (architecture.layers.includes('Database')) {
      gaps.push('Database schema design, indexing strategy, and query optimization');
    }
    if (architecture.layers.includes('CI/CD')) {
      gaps.push('Deployment pipeline and environment configuration');
    }
    if (architecture.patterns.includes('Client-Server')) {
      gaps.push('API design decisions: REST conventions, error handling, and versioning');
    }

    return gaps;
  }

  static generateAttackPoints(technologies, architecture, dependencies) {
    const attackPoints = [];

    if (technologies.some((t) => t.name === 'Express.js' || t.name === 'NestJS')) {
      attackPoints.push('How do you prevent common security vulnerabilities like SQL injection, XSS, and CSRF in your Express.js/NestJS APIs?');
    }
    if (technologies.some((t) => t.name === 'React' || t.name === 'Vue' || t.name === 'Angular')) {
      attackPoints.push('How do you prevent XSS attacks in your frontend framework, and what sanitization libraries do you use?');
    }
    if (technologies.some((t) => t.category === 'database')) {
      attackPoints.push('Explain your approach to preventing SQL injection and securing database connections in your application.');
    }
    if (technologies.some((t) => t.name === 'Docker')) {
      attackPoints.push('How do you secure your Docker containers and what base images do you use to minimize attack surface?');
    }
    if (technologies.some((t) => t.name === 'GitHub Actions' || t.name === 'CI/CD')) {
      attackPoints.push('How do you secure your CI/CD pipeline and prevent supply chain attacks in your build process?');
    }

    if (technologies.some((t) => t.name === 'React' || t.name === 'Vue' || t.name === 'Angular')) {
      attackPoints.push('How do you optimize performance in your frontend application, particularly around bundle size and rendering efficiency?');
    }
    if (dependencies.length > 50) {
      attackPoints.push('With over 50 dependencies, how do you manage bundle size and loading performance in your application?');
    }

    if (architecture.layers.includes('Frontend') && architecture.layers.includes('Backend')) {
      attackPoints.push('Explain your API design choices and how you handle versioning, error handling, and documentation in your REST/GraphQL APIs.');
    }
    if (architecture.layers.includes('Database')) {
      attackPoints.push('How do you handle database migrations, schema changes, and data consistency in your application?');
    }

    // Only add generic scalability questions if there's a backend
    if (architecture.layers.includes('Backend')) {
      attackPoints.push('How would you scale this application to handle 10x the current traffic, and what bottlenecks have you identified?');
      attackPoints.push('What monitoring and observability tools do you use to track application performance and errors in production?');
    }

    return attackPoints;
  }

  /**
   * Calculate readiness score contextual to the project type.
   * A frontend-only project is NOT penalized for missing backend/database.
   * Score is based on what's applicable to this specific project.
   */
  static calculateReadinessScore(
    filePaths,
    fileContents,
    _technologies,
    _dependencies,
    architecture
  ) {
    let score = 0;

    const isFrontendOnly = architecture?.type === 'Frontend SPA';
    const isBackendOnly = architecture?.type === 'Backend API / Service';

    // Testing presence (20 points)
    const hasTests = filePaths.some((p) =>
      /\.(test|spec)\.(ts|tsx|js|jsx)$/.test(p) ||
      p.includes('__tests__') ||
      p.includes('test/') ||
      p.includes('/tests/')
    );
    if (hasTests) score += 20;

    // Documentation presence (15 points)
    const hasReadme = filePaths.some((p) =>
      ['README.md', 'readme.md', 'README', 'README.txt'].some(name => p.endsWith(name) || p.includes(`/${name}`))
    );
    if (hasReadme) score += 15;

    // Linting/formatting configuration (10 points)
    const hasLinting = filePaths.some((p) =>
      ['.eslintrc.js', '.eslintrc.json', '.eslintrc', 'eslint.config.js',
       '.prettierrc', 'prettier.config.js', '.stylelintrc'].some(name => p.endsWith(name) || p.includes(`/${name}`))
    );
    if (hasLinting) score += 10;

    // CI/CD presence (10 points)
    const hasCI = filePaths.some((p) =>
      p.includes('.github/workflows') ||
      p.includes('.gitlab-ci') ||
      p.includes('jenkins') ||
      p.includes('.circleci') ||
      p.includes('travis')
    );
    if (hasCI) score += 10;

    // Error handling and logging (10 points)
    const hasErrorHandling = Array.from(fileContents.values()).some((content) =>
      /try\s*\{|catch\s*\(|throw\s*new\s+Error|\.catch\(|console\.error|\bwinston\b|\bpinot\b|\bdebug\b/i.test(content)
    );
    if (hasErrorHandling) score += 10;

    // Environment configuration management (10 points)
    const hasEnvExample = filePaths.some((p) =>
      ['.env.example', '.env.template', 'env.example'].some(name => p.endsWith(name) || p.includes(`/${name}`))
    );
    if (hasEnvExample) score += 10;

    // Dependency management (10 points)
    const hasLockFile = filePaths.some((p) =>
      ['package-lock.json', 'yarn.lock', 'pnpm-lock.yaml', 'Pipfile.lock', 'poetry.lock',
       'Cargo.lock', 'Gemfile.lock', 'composer.lock', 'go.sum'].some(name => p.endsWith(name) || p.includes(`/${name}`))
    );
    if (hasLockFile) score += 10;

    // Code organization and structure (15 points)
    // For frontend-only: need components + utils/lib
    // For backend: need routes + controllers + utils
    // For full-stack: need all of the above
    if (isFrontendOnly) {
      const hasFrontendStructure =
        filePaths.some(p => p.includes('/components/') || p.includes('/pages/') || p.includes('/views/')) &&
        filePaths.some(p => p.includes('/utils/') || p.includes('/lib/') || p.includes('/helpers/') || p.includes('/hooks/'));
      if (hasFrontendStructure) score += 15;
    } else if (isBackendOnly) {
      const hasBackendStructure =
        filePaths.some(p => p.includes('/routes/') || p.includes('/controllers/') || p.includes('/api/')) &&
        filePaths.some(p => p.includes('/utils/') || p.includes('/lib/') || p.includes('/helpers/') || p.includes('/middleware/'));
      if (hasBackendStructure) score += 15;
    } else {
      const hasSeparationOfConcerns =
        filePaths.some(p => p.includes('/components/') || p.includes('/services/') || p.includes('/models/') || p.includes('/controllers/')) &&
        filePaths.some(p => p.includes('/routes/') || p.includes('/api/')) &&
        filePaths.some(p => p.includes('/utils/') || p.includes('/lib/') || p.includes('/helpers/'));
      if (hasSeparationOfConcerns) score += 15;
    }

    return Math.min(score, 100);
  }

  static identifyImportantFiles(filePaths) {
    const important = [];

    for (const [file, reason] of Object.entries(IMPORTANT_CONFIGS)) {
      if (filePaths.includes(file)) {
        important.push({ path: file, reason });
      }
    }

    const entryFiles = filePaths.filter((p) =>
      /^(src\/)?(index|main|app)\.(ts|tsx|js|jsx)$/.test(p)
    );
    for (const f of entryFiles) {
      important.push({ path: f, reason: 'Application entry point' });
    }

    return important;
  }
}
