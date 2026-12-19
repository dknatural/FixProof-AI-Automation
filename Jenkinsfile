pipeline {
    agent { label "${params.WINDOWS_AGENT_LABEL}" }
    options {
        timestamps()
        timeout(time: 45, unit: 'MINUTES')
        disableConcurrentBuilds()
        skipDefaultCheckout()
        buildDiscarder(logRotator(numToKeepStr: '20', artifactNumToKeepStr: '10'))
    }
    parameters {
        string(name: 'WINDOWS_AGENT_LABEL', defaultValue: 'windows', description: 'Windows agent with Linux Docker access')
        string(name: 'APP_REVISION', defaultValue: '', description: 'Full application commit SHA containing the isolated lifecycle hook')
        string(name: 'APP_SCM_CREDENTIALS_ID', defaultValue: 'fixproof-app-github', description: 'Jenkins GitHub checkout credential ID')
        string(name: 'FONT_CACHE_PATH', defaultValue: '', description: 'Agent-local Next.js development static cache for the pinned revision')
        string(name: 'EMAIL_RECIPIENT_CREDENTIAL_ID', defaultValue: '', description: 'Optional Jenkins Secret Text credential for an approved recipient')
    }
    stages {
        stage('Checkout pinned revisions') {
            steps {
                script {
                    if (isUnix()) {
                        error('This regression requires a Windows agent.')
                    }
                    if (!(params.APP_REVISION ==~ /[a-f0-9]{40}/)) {
                        error('Set APP_REVISION to the full compatible application commit SHA.')
                    }
                    if (!params.APP_SCM_CREDENTIALS_ID.trim() || !params.FONT_CACHE_PATH.trim()) {
                        error('Configure the application checkout credential ID and the offline font cache.')
                    }
                    def automation = checkout scm
                    env.REGRESSION_RUN_ID = powershell(script: "[guid]::NewGuid().ToString('N')", returnStdout: true).trim()
                    env.APP_DIRECTORY = "jenkins-regression-${env.REGRESSION_RUN_ID}"
                    env.REGRESSION_DIRECTORY = "local-regression-${env.REGRESSION_RUN_ID}"
                    dir(env.APP_DIRECTORY) {
                        def application = checkout([
                            $class: 'GitSCM',
                            branches: [[name: params.APP_REVISION]],
                            userRemoteConfigs: [[
                                url: 'https://github.com/dknatural/fixproof-ai.git',
                                credentialsId: params.APP_SCM_CREDENTIALS_ID
                            ]]
                        ])
                        if (application.GIT_COMMIT != params.APP_REVISION) {
                            error('The application checkout differs from APP_REVISION.')
                        }
                    }
                    echo "Automation revision: ${automation.GIT_COMMIT}"
                    echo "Application revision: ${params.APP_REVISION}"
                    writeFile file: "${env.APP_DIRECTORY}/revisions.txt",
                        text: "automation=${automation.GIT_COMMIT}\napplication=${params.APP_REVISION}\n"
                }
            }
        }
        stage('Verify agent and run isolated Chromium') {
            steps {
                withEnv(["FIXPROOF_FONT_CACHE=${params.FONT_CACHE_PATH}"]) {
                    bat '''
@echo off
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/local-regression/jenkins.ps1
exit /b %ERRORLEVEL%
'''
                }
            }
        }
    }
    post {
        always {
            script {
                def summary = 'Execution results unavailable. See the console for the failing prerequisite.'
                def reportLinks = []
                if (env.REGRESSION_DIRECTORY) {
                    def full = "${env.REGRESSION_DIRECTORY}/results/full"
                    if (fileExists("${env.REGRESSION_DIRECTORY}/cleanup-authorized")) {
                        catchError(buildResult: 'FAILURE', stageResult: 'FAILURE') {
                            powershell '''
$ErrorActionPreference = 'Stop'
& scripts/local-regression/cleanup.ps1 -Project ('fixproof-recovery-' + $env:REGRESSION_RUN_ID.Substring(0,12))
$tmp = Join-Path $env:APP_DIRECTORY ("database/validate-jenkins-$env:REGRESSION_RUN_ID.ps1")
if (Test-Path -LiteralPath $tmp) { Remove-Item -LiteralPath $tmp }
'''
                        }
                    }
                    if (fileExists("${full}/summary.txt")) {
                        summary = readFile("${full}/summary.txt").trim()
                        currentBuild.description = summary
                        echo summary
                    }
                    if (fileExists("${full}/junit.xml")) {
                        junit "${full}/junit.xml"
                    }
                    archiveArtifacts allowEmptyArchive: true, artifacts: [
                        "${env.APP_DIRECTORY}/revisions.txt",
                        "${full}/results.json",
                        "${full}/summary.txt",
                        "${full}/junit.xml",
                        "${full}/html/**",
                        "${full}/allure-html/**",
                        "${full}/allure-results/**",
                        "${env.REGRESSION_DIRECTORY}/lifecycle-diagnostics.log",
                        "${env.REGRESSION_DIRECTORY}/results/lifecycle-runtime.log",
                        "${env.REGRESSION_DIRECTORY}/results/provider-calls.txt",
                        "${env.REGRESSION_DIRECTORY}/results/auth-requests.log"
                    ].join(',')
                    for (def report in [['html', 'Playwright'], ['allure-html', 'Allure']]) {
                        if (fileExists("${full}/${report[0]}/index.html")) {
                            publishHTML target: [
                                reportDir: "${full}/${report[0]}", reportFiles: 'index.html',
                                reportName: report[1], keepAll: true, allowMissing: false
                            ]
                            reportLinks.add("${report[1]}: ${env.BUILD_URL}artifact/${full}/${report[0]}/index.html")
                        }
                    }
                }
                if (params.EMAIL_RECIPIENT_CREDENTIAL_ID?.trim()) {
                    withCredentials([string(credentialsId: params.EMAIL_RECIPIENT_CREDENTIAL_ID, variable: 'REGRESSION_EMAIL_TO')]) {
                        emailext to: env.REGRESSION_EMAIL_TO,
                            subject: "FixProof Chromium ${currentBuild.currentResult} #${env.BUILD_NUMBER}",
                            body: ([summary, "Build: ${env.BUILD_URL}"] + reportLinks).join('\n')
                    }
                } else {
                    echo 'Email delivery was not configured for this run.'
                }
            }
        }
    }
}
