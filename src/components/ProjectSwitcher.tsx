import { useState } from 'react';
import type { ProjectConfig } from '../types/projects';
import { FolderPicker } from './FolderPicker';

interface ProjectSwitcherProps {
  projects: ProjectConfig[];
  activeProjectId: string | null;
  onSelect: (id: string) => void;
  onCreate: (values: Partial<ProjectConfig>) => void;
}

export function ProjectSwitcher({
  projects,
  activeProjectId,
  onSelect,
  onCreate,
}: ProjectSwitcherProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [workspacePath, setWorkspacePath] = useState('');

  const handleCreate = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    onCreate({
      name: trimmed,
      description: description.trim(),
      workspacePath: workspacePath.trim() || undefined,
    });
    setName('');
    setDescription('');
    setWorkspacePath('');
    setIsModalOpen(false);
  };

  return (
    <div className="flex items-center gap-2">
      <select
        value={activeProjectId ?? ''}
        onChange={(event) => onSelect(event.target.value)}
        className="bg-gray-900 border border-gray-700 text-gray-100 text-sm rounded px-2 py-1.5"
      >
        {projects.length === 0 && <option value="">No projects</option>}
        {projects.map((project) => (
          <option key={project.id} value={project.id}>
            {project.name}
          </option>
        ))}
      </select>
      <button
        onClick={() => setIsModalOpen(true)}
        className="px-3 py-1.5 rounded bg-cyan-700 text-white text-xs hover:bg-cyan-600"
      >
        New Project
      </button>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={() => setIsModalOpen(false)}>
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
          <div
            className="relative w-full max-w-md max-h-[90vh] overflow-y-auto bg-gray-900 border border-gray-700 rounded-xl shadow-2xl p-5"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-semibold text-white">Create Project</h2>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1 text-gray-400 hover:text-white hover:bg-gray-800 rounded"
              >
                ✕
              </button>
            </div>

            <form className="space-y-3" onSubmit={handleCreate}>
              <div>
                <label className="text-sm text-gray-300">Name</label>
                <input
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  className="mt-1 w-full px-3 py-2 rounded bg-gray-800 border border-gray-700 text-white"
                  placeholder="Project name"
                  required
                />
              </div>
              <div>
                <label className="text-sm text-gray-300">Description</label>
                <textarea
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  className="mt-1 w-full px-3 py-2 rounded bg-gray-800 border border-gray-700 text-white min-h-[80px]"
                  placeholder="What is this project?"
                />
              </div>
              <div>
                <label className="text-sm text-gray-300">Project Folder</label>
                <div className="mt-1">
                  <FolderPicker
                    value={workspacePath}
                    onChange={setWorkspacePath}
                    placeholder="~/projects/my-project"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-3 py-1.5 rounded bg-gray-700 text-gray-200 hover:bg-gray-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded bg-cyan-600 text-white hover:bg-cyan-500"
                >
                  Create
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
