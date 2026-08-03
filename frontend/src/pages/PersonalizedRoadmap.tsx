import { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Circle,
  Clock3,
  ExternalLink,
  Loader2,
  Map,
  RotateCcw,
  Sparkles,
  Target,
} from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { useWorkspace } from '../context/workspace';
import { apiFetch } from '../lib/api';

const ROADMAP_KEY = 'career_quest_roadmap';

type Course = {
  title: string;
  provider: string;
  url: string;
  rating?: number;
};

type Milestone = {
  id: string;
  title: string;
  startWeek: number;
  endWeek: number;
  objective: string;
  skills: string[];
  tasks: string[];
  project?: string | null;
  completionCriteria: string;
  resources: Course[];
  completed: boolean;
};

type Roadmap = {
  id: string;
  title: string;
  summary: string;
  targetRole: string;
  weeklyHours: number;
  durationWeeks: number;
  skillGaps: string[];
  milestones: Milestone[];
};

export default function PersonalizedRoadmap() {
  const { targetRole: workspaceRole, setTargetRole: saveWorkspaceRole } = useWorkspace();
  const [searchParams] = useSearchParams();
  const [activeRoadmap, setActiveRoadmap] = useState<Roadmap | null>(() => {
    try {
      return JSON.parse(localStorage.getItem(ROADMAP_KEY) || 'null') as Roadmap | null;
    } catch {
      return null;
    }
  });
  const [targetRole, setTargetRole] = useState(
    searchParams.get('career') || workspaceRole || activeRoadmap?.targetRole || '',
  );
  const [skills, setSkills] = useState('');
  const [experienceLevel, setExperienceLevel] = useState('entry');
  const [weeklyHours, setWeeklyHours] = useState(8);
  const [durationWeeks, setDurationWeeks] = useState(12);
  const [goals, setGoals] = useState('');
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (activeRoadmap) {
      localStorage.setItem(ROADMAP_KEY, JSON.stringify(activeRoadmap));
    }
  }, [activeRoadmap]);

  const generate = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setGenerating(true);
    try {
      const data = await apiFetch<{ roadmap: Roadmap }>('/api/roadmaps/generate', {
        method: 'POST',
        body: JSON.stringify({
          targetRole,
          weeklyHours,
          durationWeeks,
          goals,
          profile: {
            targetRole,
            experienceLevel,
            skills: skills.split(',').map((item) => item.trim()).filter(Boolean),
          },
        }),
      });
      setActiveRoadmap(data.roadmap);
      saveWorkspaceRole(targetRole);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not generate roadmap.');
    } finally {
      setGenerating(false);
    }
  };

  const toggleMilestone = (milestone: Milestone) => {
    setActiveRoadmap((current) => {
      if (!current) return current;
      return {
        ...current,
        milestones: current.milestones.map((item) => (
          item.id === milestone.id ? { ...item, completed: !item.completed } : item
        )),
      };
    });
  };

  const resetRoadmap = () => {
    localStorage.removeItem(ROADMAP_KEY);
    setActiveRoadmap(null);
  };

  const completedCount = activeRoadmap?.milestones.filter((item) => item.completed).length || 0;
  const progress = activeRoadmap?.milestones.length
    ? Math.round((completedCount / activeRoadmap.milestones.length) * 100)
    : 0;

  return (
    <div className="tool-shell">
      <section className="tool-intro">
        <div>
          <span className="eyebrow"><Map className="h-4 w-4" /> Action plan</span>
          <h1>Turn a target role into a plan you can actually finish.</h1>
          <p>
            Build a focused weekly roadmap with projects, completion criteria, and matching
            learning resources. Progress stays in this browser, with no account required.
          </p>
        </div>
        <div className="tool-intro-note">
          <Check className="h-5 w-5" />
          <span>Private by default. Saved only on this device.</span>
        </div>
      </section>

      <div className="mt-8 grid gap-7 xl:grid-cols-[360px_1fr]">
        <form onSubmit={generate} className="studio-panel h-fit p-6 xl:sticky xl:top-28">
          <div className="flex items-center gap-3">
            <span className="icon-tile bg-cq-lime"><Sparkles className="h-5 w-5" /></span>
            <div>
              <p className="eyebrow-text">Roadmap builder</p>
              <h2 className="text-xl font-extrabold">Set your direction</h2>
            </div>
          </div>

          <FormField label="Target role">
            <input
              value={targetRole}
              onChange={(event) => setTargetRole(event.target.value)}
              required
              className="form-input"
              placeholder="Backend Developer"
            />
          </FormField>
          <FormField label="Current skills">
            <textarea
              value={skills}
              onChange={(event) => setSkills(event.target.value)}
              className="form-input min-h-24"
              placeholder="Python, SQL, Git"
            />
          </FormField>
          <FormField label="Experience level">
            <select
              value={experienceLevel}
              onChange={(event) => setExperienceLevel(event.target.value)}
              className="form-input"
            >
              <option value="entry">Entry</option>
              <option value="junior">Junior</option>
              <option value="mid">Mid-level</option>
              <option value="senior">Senior</option>
            </select>
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Hours/week">
              <input
                type="number"
                min={1}
                max={40}
                value={weeklyHours}
                onChange={(event) => setWeeklyHours(Number(event.target.value))}
                className="form-input"
              />
            </FormField>
            <FormField label="Weeks">
              <input
                type="number"
                min={4}
                max={52}
                value={durationWeeks}
                onChange={(event) => setDurationWeeks(Number(event.target.value))}
                className="form-input"
              />
            </FormField>
          </div>
          <FormField label="What success looks like">
            <textarea
              value={goals}
              onChange={(event) => setGoals(event.target.value)}
              className="form-input min-h-24"
              placeholder="Become ready for junior backend interviews"
            />
          </FormField>
          {error && <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700">{error}</p>}
          <button disabled={generating} className="primary-button mt-5 w-full">
            {generating && <Loader2 className="h-5 w-5 animate-spin" />}
            {generating ? 'Building your plan...' : activeRoadmap ? 'Generate a new roadmap' : 'Build my roadmap'}
          </button>
        </form>

        <section>
          {!activeRoadmap ? (
            <div className="studio-empty min-h-[520px]">
              <div className="empty-orbit">
                <Target className="h-11 w-11" />
              </div>
              <p className="eyebrow-text">Your next move</p>
              <h2>One clear plan will appear here.</h2>
              <p>
                Add your role, current skills, and available time. Career Quest will organize
                the work into realistic milestones instead of a generic checklist.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="relative overflow-hidden rounded-[2rem] bg-cq-ink p-7 text-white shadow-xl">
                <div className="absolute -right-12 -top-16 h-48 w-48 rounded-full border-[28px] border-cq-lime/20" />
                <div className="relative">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <span className="eyebrow text-cq-lime">
                      <Clock3 className="h-4 w-4" />
                      {activeRoadmap.durationWeeks} weeks / {activeRoadmap.weeklyHours} hours weekly
                    </span>
                    <button
                      type="button"
                      onClick={resetRoadmap}
                      className="inline-flex items-center gap-2 rounded-full border border-white/20 px-3 py-2 text-xs font-bold text-slate-300 hover:bg-white/10"
                    >
                      <RotateCcw className="h-4 w-4" /> Start over
                    </button>
                  </div>
                  <h2 className="mt-4 max-w-3xl text-3xl font-black">{activeRoadmap.title}</h2>
                  <p className="mt-3 max-w-3xl leading-7 text-slate-300">{activeRoadmap.summary}</p>
                  <div className="mt-6 flex items-end gap-5">
                    <span className="text-5xl font-black text-cq-lime">{progress}%</span>
                    <div className="flex-1 pb-2">
                      <div className="h-2 overflow-hidden rounded-full bg-white/15">
                        <div className="h-full bg-cq-lime transition-all" style={{ width: `${progress}%` }} />
                      </div>
                      <p className="mt-2 text-sm text-slate-400">
                        {completedCount} of {activeRoadmap.milestones.length} milestones complete
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {activeRoadmap.milestones.map((milestone, index) => (
                <article
                  key={milestone.id}
                  className={`studio-panel p-6 transition ${milestone.completed ? 'ring-2 ring-emerald-300' : ''}`}
                >
                  <div className="flex items-start gap-4">
                    <button
                      type="button"
                      onClick={() => toggleMilestone(milestone)}
                      className="mt-1 shrink-0 text-emerald-600"
                      aria-label={`Mark ${milestone.title} ${milestone.completed ? 'incomplete' : 'complete'}`}
                    >
                      {milestone.completed
                        ? <CheckCircle2 className="h-8 w-8" />
                        : <Circle className="h-8 w-8 text-slate-300" />}
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="step-number">{String(index + 1).padStart(2, '0')}</span>
                        <p className="eyebrow-text">Weeks {milestone.startWeek}-{milestone.endWeek}</p>
                      </div>
                      <h3 className="mt-3 text-2xl font-black">{milestone.title}</h3>
                      <p className="mt-2 leading-7 text-slate-600">{milestone.objective}</p>
                      <div className="mt-4 flex flex-wrap gap-2">
                        {milestone.skills.map((skill) => (
                          <span key={skill} className="skill-chip">{skill}</span>
                        ))}
                      </div>
                      <ul className="mt-5 grid gap-2 text-slate-700">
                        {milestone.tasks.map((task) => (
                          <li key={task} className="flex gap-2">
                            <Check className="mt-1 h-4 w-4 shrink-0 text-emerald-600" />
                            <span>{task}</span>
                          </li>
                        ))}
                      </ul>
                      {milestone.project && (
                        <p className="mt-5 rounded-2xl bg-amber-50 p-4 text-sm leading-6">
                          <strong>Portfolio proof:</strong> {milestone.project}
                        </p>
                      )}
                      <p className="mt-4 text-sm text-slate-500">
                        <strong>Complete when:</strong> {milestone.completionCriteria}
                      </p>
                      {!!milestone.resources.length && (
                        <div className="mt-5 border-t border-slate-200 pt-5">
                          <p className="font-bold">Resources for this milestone</p>
                          <div className="mt-3 grid gap-3 md:grid-cols-2">
                            {milestone.resources.map((course) => (
                              <a
                                key={`${course.title}-${course.provider}`}
                                href={course.url}
                                target="_blank"
                                rel="noreferrer"
                                className="resource-link"
                              >
                                <span>
                                  <strong className="block text-slate-900">{course.title}</strong>
                                  <span className="text-sm text-slate-500">{course.provider}</span>
                                </span>
                                <ExternalLink className="h-4 w-4 shrink-0" />
                              </a>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function FormField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="mt-5 block">
      <span className="mb-2 block text-sm font-bold text-slate-700">{label}</span>
      {children}
    </label>
  );
}
