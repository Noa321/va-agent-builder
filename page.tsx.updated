'use client';

import { useState, useRef } from 'react';
import { Upload, FileText, Cpu, Download, Loader2, Plus, X, Eye, Settings, Zap } from 'lucide-react';

type InputFile = {
  id: string;
  name: string;
  type: 'pdf' | 'json' | 'text';
  content: string;
  role: 'script' | 'transcript' | 'template' | 'reference';
};

type AgentConfig = {
  agentName: string;
  voiceId: string;
  language: string;
  industry: string;
  additionalInstructions: string;
};

export default function Home() {
  const [files, setFiles] = useState<InputFile[]>([]);
  const [textInput, setTextInput] = useState('');
  const [aiEngine, setAiEngine] = useState<'claude' | 'openai'>('claude');
  const [apiKey, setApiKey] = useState('');
  const [agentConfig, setAgentConfig] = useState<AgentConfig>({
    agentName: '',
    voiceId: '11labs-Hailey',
    language: 'en-US',
    industry: '',
    additionalInstructions: '',
  });
  const [generatedJson, setGeneratedJson] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [showPreview, setShowPreview] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadingCount, setUploadingCount] = useState(0);

  const processFiles = async (fileList: File[]) => {
    setUploadingCount(fileList.length);

    for (const file of fileList) {
      const ext = file.name.split('.').pop()?.toLowerCase();

      if (ext === 'json') {
        const text = await file.text();
        setFiles(prev => [...prev, {
          id: crypto.randomUUID(),
          name: file.name,
          type: 'json',
          content: text,
          role: 'template',
        }]);
      } else if (ext === 'pdf') {
        // Send PDF to server for parsing
        const formData = new FormData();
        formData.append('file', file);

        try {
          const res = await fetch('/api/parse', { method: 'POST', body: formData });
          if (!res.ok) {
            throw new Error(`Server returned ${res.status}`);
          }
          const data = await res.json();
          if (data.error) {
            throw new Error(data.error);
          }
          if (data.text) {
            setFiles(prev => [...prev, {
              id: crypto.randomUUID(),
              name: file.name,
              type: 'pdf',
              content: data.text,
              role: 'script',
            }]);
          }
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Unknown error';
          setError(`Failed to parse ${file.name}: ${msg}`);
        }
      } else if (ext === 'txt' || ext === 'md') {
        const text = await file.text();
        setFiles(prev => [...prev, {
          id: crypto.randomUUID(),
          name: file.name,
          type: 'text',
          content: text,
          role: 'script',
        }]);
      } else {
        setError(`Unsupported file type: ${file.name}. Use PDF, JSON, or TXT files.`);
      }
    }
    setUploadingCount(0);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const uploadedFiles = e.target.files;
    if (!uploadedFiles) return;
    await processFiles(Array.from(uploadedFiles));
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const droppedFiles = Array.from(e.dataTransfer.files);
    if (droppedFiles.length > 0) {
      await processFiles(droppedFiles);
    }
  };

  const addTextInput = () => {
    if (!textInput.trim()) return;
    setFiles(prev => [...prev, {
      id: crypto.randomUUID(),
      name: `Text input ${prev.filter(f => f.type === 'text').length + 1}`,
      type: 'text',
      content: textInput,
      role: 'script',
    }]);
    setTextInput('');
  };

  const removeFile = (id: string) => {
    setFiles(prev => prev.filter(f => f.id !== id));
  };

  const updateFileRole = (id: string, role: InputFile['role']) => {
    setFiles(prev => prev.map(f => f.id === id ? { ...f, role } : f));
  };

  const generateAgent = async () => {
    if (!apiKey) { setError('Please enter your API key'); return; }
    if (files.length === 0) { setError('Please upload at least one document'); return; }

    setIsGenerating(true);
    setError(null);

    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          files: files.map(f => ({ name: f.name, type: f.type, content: f.content, role: f.role })),
          aiEngine,
          apiKey,
          agentConfig,
        }),
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || 'Generation failed');
      }

      const data = await res.json();
      setGeneratedJson(JSON.stringify(data.agent, null, 2));
      setStep(3);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Generation failed';
      setError(message);
    } finally {
      setIsGenerating(false);
    }
  };

  const downloadJson = () => {
    if (!generatedJson) return;
    const blob = new Blob([generatedJson], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${agentConfig.agentName || 'agent'}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen">
      {/* Header */}
      <header className="border-b border-gray-800 bg-gray-950/80 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-500 to-indigo-600 flex items-center justify-center">
              <Zap className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold">VA Agent Builder</h1>
              <p className="text-xs text-gray-400">Client docs → Retell.ai agent JSON</p>
            </div>
          </div>
          {/* Step indicator */}
          <div className="flex items-center gap-2">
            {[1, 2, 3].map(s => (
              <button
                key={s}
                onClick={() => s <= step ? setStep(s as 1|2|3) : null}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                  step === s
                    ? 'bg-violet-600 text-white'
                    : s < step
                    ? 'bg-gray-800 text-gray-300 hover:bg-gray-700 cursor-pointer'
                    : 'bg-gray-900 text-gray-600'
                }`}
              >
                <span className="w-5 h-5 rounded-full bg-black/20 flex items-center justify-center text-xs">{s}</span>
                {s === 1 ? 'Upload' : s === 2 ? 'Configure' : 'Generate'}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-8">
        {error && (
          <div className="mb-6 p-4 bg-red-900/30 border border-red-800 rounded-xl text-red-300 flex items-center justify-between">
            <span>{error}</span>
            <button onClick={() => setError(null)}><X className="w-4 h-4" /></button>
          </div>
        )}

        {/* STEP 1: Upload Documents */}
        {step === 1 && (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-bold mb-2">Upload Client Documents</h2>
              <p className="text-gray-400">Upload call scripts, transcripts, or an existing agent JSON as a template.</p>
            </div>

            {/* Upload area */}
            <div
              className={`border-2 border-dashed rounded-2xl p-12 text-center transition-colors cursor-pointer ${
                isDragging
                  ? 'border-violet-400 bg-violet-900/20'
                  : 'border-gray-700 hover:border-violet-500'
              }`}
              onClick={() => fileInputRef.current?.click()}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
            >
              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                accept=".pdf,.json,.txt,.md"
                multiple
                onChange={handleFileUpload}
              />
              {uploadingCount > 0 ? (
                <>
                  <Loader2 className="w-12 h-12 text-violet-400 mx-auto mb-4 animate-spin" />
                  <p className="text-lg text-violet-300 mb-1">Processing {uploadingCount} file(s)...</p>
                </>
              ) : isDragging ? (
                <>
                  <Upload className="w-12 h-12 text-violet-400 mx-auto mb-4" />
                  <p className="text-lg text-violet-300 mb-1">Drop files to upload</p>
                </>
              ) : (
                <>
                  <Upload className="w-12 h-12 text-gray-500 mx-auto mb-4" />
                  <p className="text-lg text-gray-300 mb-1">Drop files here or click to upload</p>
                  <p className="text-sm text-gray-500">PDF scripts, JSON templates, or text files</p>
                </>
              )}
            </div>

            {/* Text paste area */}
            <div className="bg-gray-900 rounded-2xl p-6 border border-gray-800">
              <h3 className="text-sm font-medium text-gray-300 mb-3 flex items-center gap-2">
                <FileText className="w-4 h-4" />
                Or paste text directly
              </h3>
              <textarea
                value={textInput}
                onChange={e => setTextInput(e.target.value)}
                className="w-full h-40 bg-gray-950 border border-gray-700 rounded-xl p-4 text-sm text-gray-300 resize-none focus:outline-none focus:border-violet-500"
                placeholder="Paste call scripts, requirements, notes, or any text that describes how the agent should behave..."
              />
              <button
                onClick={addTextInput}
                disabled={!textInput.trim()}
                className="mt-3 px-4 py-2 bg-gray-800 hover:bg-gray-700 rounded-lg text-sm font-medium flex items-center gap-2 disabled:opacity-40"
              >
                <Plus className="w-4 h-4" /> Add Text
              </button>
            </div>

            {/* Uploaded files list */}
            {files.length > 0 && (
              <div className="bg-gray-900 rounded-2xl p-6 border border-gray-800">
                <h3 className="text-sm font-medium text-gray-300 mb-4">
                  Uploaded Documents ({files.length})
                </h3>
                <div className="space-y-3">
                  {files.map(file => (
                    <div key={file.id} className="flex items-center justify-between bg-gray-950 rounded-xl p-4 border border-gray-800">
                      <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-lg flex items-center justify-center text-xs font-bold uppercase ${
                          file.type === 'pdf' ? 'bg-red-900/50 text-red-400' :
                          file.type === 'json' ? 'bg-yellow-900/50 text-yellow-400' :
                          'bg-blue-900/50 text-blue-400'
                        }`}>
                          {file.type}
                        </div>
                        <div>
                          <p className="text-sm font-medium">{file.name}</p>
                          <p className="text-xs text-gray-500">{(file.content.length / 1024).toFixed(1)}KB</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <select
                          value={file.role}
                          onChange={e => updateFileRole(file.id, e.target.value as InputFile['role'])}
                          className="bg-gray-800 border border-gray-700 rounded-lg px-3 py-1.5 text-sm text-gray-300"
                        >
                          <option value="script">Call Script</option>
                          <option value="transcript">Call Transcript</option>
                          <option value="template">Agent Template (JSON)</option>
                          <option value="reference">Reference Doc</option>
                        </select>
                        <button onClick={() => removeFile(file.id)} className="text-gray-500 hover:text-red-400">
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <button
              onClick={() => setStep(2)}
              disabled={files.length === 0}
              className="w-full py-4 bg-violet-600 hover:bg-violet-500 rounded-xl text-lg font-semibold disabled:opacity-40 transition-colors"
            >
              Continue to Configuration →
            </button>
          </div>
        )}

        {/* STEP 2: Configure Agent */}
        {step === 2 && (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-bold mb-2">Configure Agent</h2>
              <p className="text-gray-400">Set the agent name, voice, and AI engine for generation.</p>
            </div>

            <div className="grid grid-cols-2 gap-6">
              {/* Left column - Agent settings */}
              <div className="space-y-6">
                <div className="bg-gray-900 rounded-2xl p-6 border border-gray-800">
                  <h3 className="text-sm font-medium text-gray-300 mb-4 flex items-center gap-2">
                    <Settings className="w-4 h-4" /> Agent Settings
                  </h3>
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm text-gray-400 mb-1">Agent Name</label>
                      <input
                        type="text"
                        value={agentConfig.agentName}
                        onChange={e => setAgentConfig(c => ({ ...c, agentName: e.target.value }))}
                        className="w-full bg-gray-950 border border-gray-700 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:border-violet-500"
                        placeholder="e.g., NeuroQ Sales Agent V1"
                      />
                    </div>
                    <div>
                      <label className="block text-sm text-gray-400 mb-1">Industry</label>
                      <input
                        type="text"
                        value={agentConfig.industry}
                        onChange={e => setAgentConfig(c => ({ ...c, industry: e.target.value }))}
                        className="w-full bg-gray-950 border border-gray-700 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:border-violet-500"
                        placeholder="e.g., Health supplements, Real estate, Insurance"
                      />
                    </div>
                    <div>
                      <label className="block text-sm text-gray-400 mb-1">Voice</label>
                      <select
                        value={agentConfig.voiceId}
                        onChange={e => setAgentConfig(c => ({ ...c, voiceId: e.target.value }))}
                        className="w-full bg-gray-950 border border-gray-700 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:border-violet-500"
                      >
                        <option value="11labs-Hailey">Hailey (Female, Friendly)</option>
                        <option value="11labs-Emma">Emma (Female, Professional)</option>
                        <option value="11labs-Myra">Myra (Female, Warm)</option>
                        <option value="11labs-Josh">Josh (Male, Professional)</option>
                        <option value="11labs-Mark">Mark (Male, Conversational)</option>
                        <option value="11labs-Chris">Chris (Male, Energetic)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm text-gray-400 mb-1">Language</label>
                      <select
                        value={agentConfig.language}
                        onChange={e => setAgentConfig(c => ({ ...c, language: e.target.value }))}
                        className="w-full bg-gray-950 border border-gray-700 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:border-violet-500"
                      >
                        <option value="en-US">English (US)</option>
                        <option value="en-GB">English (UK)</option>
                        <option value="es-ES">Spanish</option>
                        <option value="fr-FR">French</option>
                        <option value="de-DE">German</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm text-gray-400 mb-1">Additional Instructions</label>
                      <textarea
                        value={agentConfig.additionalInstructions}
                        onChange={e => setAgentConfig(c => ({ ...c, additionalInstructions: e.target.value }))}
                        className="w-full h-24 bg-gray-950 border border-gray-700 rounded-lg px-4 py-2.5 text-sm resize-none focus:outline-none focus:border-violet-500"
                        placeholder="Any special instructions for the AI when generating the agent..."
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Right column - AI Engine */}
              <div className="space-y-6">
                <div className="bg-gray-900 rounded-2xl p-6 border border-gray-800">
                  <h3 className="text-sm font-medium text-gray-300 mb-4 flex items-center gap-2">
                    <Cpu className="w-4 h-4" /> AI Engine
                  </h3>
                  <div className="space-y-3 mb-6">
                    <button
                      onClick={() => setAiEngine('claude')}
                      className={`w-full p-4 rounded-xl border-2 text-left transition-all ${
                        aiEngine === 'claude'
                          ? 'border-violet-500 bg-violet-900/20'
                          : 'border-gray-700 bg-gray-950 hover:border-gray-600'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold">Claude (Anthropic)</span>
                        {aiEngine === 'claude' && <span className="text-xs bg-violet-600 px-2 py-0.5 rounded-full">Selected</span>}
                      </div>
                      <p className="text-xs text-gray-400 mt-1">Best for complex conversation flows and compliance-heavy scripts</p>
                    </button>
                    <button
                      onClick={() => setAiEngine('openai')}
                      className={`w-full p-4 rounded-xl border-2 text-left transition-all ${
                        aiEngine === 'openai'
                          ? 'border-green-500 bg-green-900/20'
                          : 'border-gray-700 bg-gray-950 hover:border-gray-600'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold">GPT-4 (OpenAI)</span>
                        {aiEngine === 'openai' && <span className="text-xs bg-green-600 px-2 py-0.5 rounded-full">Selected</span>}
                      </div>
                      <p className="text-xs text-gray-400 mt-1">Fast generation with strong JSON structuring</p>
                    </button>
                  </div>
                  <div>
                    <label className="block text-sm text-gray-400 mb-1">
                      {aiEngine === 'claude' ? 'Anthropic' : 'OpenAI'} API Key
                    </label>
                    <input
                      type="password"
                      value={apiKey}
                      onChange={e => setApiKey(e.target.value)}
                      className="w-full bg-gray-950 border border-gray-700 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:border-violet-500"
                      placeholder={aiEngine === 'claude' ? 'sk-ant-...' : 'sk-...'}
                    />
                    <p className="text-xs text-gray-500 mt-1">Your key is sent to the server only for this request and is never stored.</p>
                  </div>
                </div>

                {/* Documents summary */}
                <div className="bg-gray-900 rounded-2xl p-6 border border-gray-800">
                  <h3 className="text-sm font-medium text-gray-300 mb-3">Documents ({files.length})</h3>
                  <div className="space-y-2">
                    {files.map(f => (
                      <div key={f.id} className="flex items-center gap-2 text-sm text-gray-400">
                        <span className={`w-2 h-2 rounded-full ${
                          f.role === 'script' ? 'bg-green-500' :
                          f.role === 'template' ? 'bg-yellow-500' :
                          f.role === 'transcript' ? 'bg-blue-500' : 'bg-gray-500'
                        }`} />
                        <span>{f.name}</span>
                        <span className="text-gray-600">({f.role})</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <button
              onClick={generateAgent}
              disabled={isGenerating || !apiKey}
              className="w-full py-4 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 rounded-xl text-lg font-semibold disabled:opacity-40 transition-all flex items-center justify-center gap-3"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Generating Agent JSON... This may take a minute.
                </>
              ) : (
                <>
                  <Zap className="w-5 h-5" />
                  Generate Retell Agent
                </>
              )}
            </button>
          </div>
        )}

        {/* STEP 3: Preview & Download */}
        {step === 3 && generatedJson && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-bold mb-2">Agent Generated!</h2>
                <p className="text-gray-400">Review the JSON below and download it to import into Retell.ai</p>
              </div>
              <div className="flex gap-3">
                <button
                  onClick={() => setShowPreview(!showPreview)}
                  className="px-4 py-2.5 bg-gray-800 hover:bg-gray-700 rounded-xl text-sm font-medium flex items-center gap-2"
                >
                  <Eye className="w-4 h-4" />
                  {showPreview ? 'Show JSON' : 'Show Summary'}
                </button>
                <button
                  onClick={downloadJson}
                  className="px-6 py-2.5 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 rounded-xl text-sm font-semibold flex items-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  Download JSON
                </button>
              </div>
            </div>

            {showPreview ? (
              <div className="bg-gray-900 rounded-2xl p-6 border border-gray-800">
                <AgentSummary json={generatedJson} />
              </div>
            ) : (
              <div className="bg-gray-900 rounded-2xl border border-gray-800 overflow-hidden">
                <div className="flex items-center justify-between px-4 py-3 bg-gray-800/50 border-b border-gray-800">
                  <span className="text-sm text-gray-400">{agentConfig.agentName || 'agent'}.json</span>
                  <button
                    onClick={() => navigator.clipboard.writeText(generatedJson)}
                    className="text-xs text-gray-400 hover:text-white px-3 py-1 bg-gray-700 rounded-lg"
                  >
                    Copy
                  </button>
                </div>
                <textarea
                  value={generatedJson}
                  onChange={e => setGeneratedJson(e.target.value)}
                  className="w-full h-[600px] bg-gray-950 p-4 text-sm font-mono text-green-400 resize-none focus:outline-none"
                  spellCheck={false}
                />
              </div>
            )}

            <div className="flex gap-3">
              <button
                onClick={() => { setStep(1); setGeneratedJson(null); }}
                className="flex-1 py-3 bg-gray-800 hover:bg-gray-700 rounded-xl text-sm font-medium"
              >
                Start New Agent
              </button>
              <button
                onClick={() => setStep(2)}
                className="flex-1 py-3 bg-gray-800 hover:bg-gray-700 rounded-xl text-sm font-medium"
              >
                ← Back to Configure
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

function AgentSummary({ json }: { json: string }) {
  try {
    const agent = JSON.parse(json);
    const nodes = agent.conversationFlow?.nodes || [];
    const nodeTypes: Record<string, number> = {};
    nodes.forEach((n: { type: string }) => {
      nodeTypes[n.type] = (nodeTypes[n.type] || 0) + 1;
    });

    return (
      <div className="space-y-6">
        <div className="grid grid-cols-4 gap-4">
          <div className="bg-gray-950 rounded-xl p-4 border border-gray-800">
            <p className="text-2xl font-bold text-violet-400">{nodes.length}</p>
            <p className="text-xs text-gray-400">Total Nodes</p>
          </div>
          <div className="bg-gray-950 rounded-xl p-4 border border-gray-800">
            <p className="text-2xl font-bold text-green-400">{nodeTypes['conversation'] || 0}</p>
            <p className="text-xs text-gray-400">Conversation</p>
          </div>
          <div className="bg-gray-950 rounded-xl p-4 border border-gray-800">
            <p className="text-2xl font-bold text-yellow-400">{nodeTypes['extract_dynamic_variables'] || 0}</p>
            <p className="text-xs text-gray-400">Extraction</p>
          </div>
          <div className="bg-gray-950 rounded-xl p-4 border border-gray-800">
            <p className="text-2xl font-bold text-blue-400">{nodeTypes['function'] || 0}</p>
            <p className="text-xs text-gray-400">API Calls</p>
          </div>
        </div>

        <div>
          <h3 className="text-sm font-medium text-gray-300 mb-3">Agent Configuration</h3>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="bg-gray-950 rounded-lg p-3 border border-gray-800">
              <span className="text-gray-500">Name:</span> <span className="text-gray-200">{agent.agent_name}</span>
            </div>
            <div className="bg-gray-950 rounded-lg p-3 border border-gray-800">
              <span className="text-gray-500">Voice:</span> <span className="text-gray-200">{agent.voice_id}</span>
            </div>
            <div className="bg-gray-950 rounded-lg p-3 border border-gray-800">
              <span className="text-gray-500">Language:</span> <span className="text-gray-200">{agent.language}</span>
            </div>
            <div className="bg-gray-950 rounded-lg p-3 border border-gray-800">
              <span className="text-gray-500">Engine:</span> <span className="text-gray-200">{agent.response_engine?.type}</span>
            </div>
          </div>
        </div>

        <div>
          <h3 className="text-sm font-medium text-gray-300 mb-3">Conversation Flow</h3>
          <div className="space-y-2">
            {nodes.map((node: { id: string; name: string; type: string; edges?: { id: string }[] }, i: number) => (
              <div key={node.id || i} className="flex items-center gap-3 bg-gray-950 rounded-lg p-3 border border-gray-800">
                <span className={`w-2 h-2 rounded-full ${
                  node.type === 'conversation' ? 'bg-green-500' :
                  node.type === 'extract_dynamic_variables' ? 'bg-yellow-500' :
                  node.type === 'function' ? 'bg-blue-500' :
                  node.type === 'end' ? 'bg-red-500' :
                  'bg-gray-500'
                }`} />
                <span className="text-sm text-gray-300 font-medium">{node.name}</span>
                <span className="text-xs text-gray-600">{node.type}</span>
                <span className="text-xs text-gray-600 ml-auto">{node.edges?.length || 0} edges</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  } catch {
    return <p className="text-red-400">Failed to parse JSON</p>;
  }
}
