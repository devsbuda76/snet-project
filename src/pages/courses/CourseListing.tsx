import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useState, useCallback, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Loader2, Play, Clock, Eye, X, Video, GraduationCap, Code, Briefcase, Lightbulb, Palette, Heart, Monitor, ListVideo, ChevronLeft, School, Building2, BookOpen, FileText, Upload, Trash2, Download, Plus, MonitorPlay, PenLine, CalendarClock, CheckCircle2 } from 'lucide-react';
import { useResources, type EducationalResource } from '@/hooks/useResources';
import { useAuth } from '@/contexts/AuthContext';
import { useClassroomSessions } from '@/hooks/useAdminData';
import { supabase } from '@/lib/supabase';
import { toast } from 'sonner';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog';

const API_KEY = import.meta.env.VITE_YOUTUBE_API_KEY;

const subjects = ['Mathematics', 'Physical Sciences', 'Life Sciences', 'English', 'Geography', 'History', 'Accounting', 'IT', 'Business Studies', 'Economics'];

// Comprehensive SA education subjects for autocomplete
const SA_SUBJECTS = {
  'Primary School': [
    'Mathematics', 'English Home Language', 'English First Additional Language',
    'Afrikaans Home Language', 'Afrikaans First Additional Language', 'IsiZulu',
    'IsiXhosa', 'Sesotho', 'Setswana', 'Sepedi', 'Tshivenda', 'Xitsonga',
    'IsiNdebele', 'SiSwati', 'Life Skills', 'Natural Sciences & Technology',
    'Social Sciences', 'Creative Arts', 'Economic & Management Sciences',
  ],
  'High School': [
    'Mathematics', 'Mathematical Literacy', 'Physical Sciences', 'Life Sciences',
    'English Home Language', 'English First Additional Language',
    'Afrikaans Home Language', 'Afrikaans First Additional Language',
    'IsiZulu', 'IsiXhosa', 'Sesotho', 'Setswana', 'Sepedi',
    'Accounting', 'Business Studies', 'Economics', 'Geography', 'History',
    'Information Technology', 'Computer Applications Technology',
    'Engineering Graphics & Design', 'Agricultural Sciences',
    'Tourism', 'Consumer Studies', 'Dramatic Arts', 'Visual Arts', 'Music',
    'Life Orientation', 'Religion Studies', 'Civil Technology',
    'Electrical Technology', 'Mechanical Technology',
  ],
  'TVET': [
    'Mathematics N1', 'Mathematics N2', 'Mathematics N3', 'Mathematics N4',
    'Engineering Science N1', 'Engineering Science N2', 'Engineering Science N3', 'Engineering Science N4',
    'Industrial Electronics N1', 'Industrial Electronics N2', 'Industrial Electronics N3', 'Industrial Electronics N4',
    'Electrical Trade Theory N1', 'Electrical Trade Theory N2', 'Electrical Trade Theory N3',
    'Mechanotechnology N3', 'Electrotechnology N3',
    'Entrepreneurship & Business Management N4', 'Entrepreneurship & Business Management N5', 'Entrepreneurship & Business Management N6',
    'Management Communication N4', 'Computer Practice N4', 'Computer Practice N5', 'Computer Practice N6',
    'Financial Accounting N4', 'Financial Accounting N5', 'Financial Accounting N6',
    'Cost & Management Accounting N5', 'Cost & Management Accounting N6',
    'Public Administration N4', 'Public Administration N5', 'Public Administration N6',
    'Office Practice N4', 'Office Practice N5', 'Office Practice N6',
    'Marketing Management N4', 'Marketing Management N5', 'Marketing Management N6',
    'Personnel Management N4', 'Personnel Management N5', 'Personnel Management N6',
    'NCV English', 'NCV Mathematics', 'NCV Life Orientation',
    'NCV Office Data Processing', 'NCV Information Technology & Computer Science',
    'NCV New Venture Creation', 'NCV Tourism', 'NCV Hospitality',
    'NCV Engineering Fundamentals', 'NCV Electrical Infrastructure Construction',
    'NCV Civil Engineering & Building Construction',
  ],
};
const ALL_SA_SUBJECTS = [...new Set(Object.values(SA_SUBJECTS).flat())].sort();

// ── YouTube types ──
interface YouTubeVideo {
  id: string;
  title: string;
  description: string;
  thumbnail: string;
  channelTitle: string;
  publishedAt: string;
  viewCount?: string;
  duration?: string;
}

// ── Playlist / Course types ──
interface YouTubePlaylist {
  id: string;
  title: string;
  description: string;
  thumbnail: string;
  channelTitle: string;
  itemCount: number;
  publishedAt: string;
}

interface PlaylistItem {
  id: string;
  videoId: string;
  title: string;
  thumbnail: string;
  position: number;
}

const formatDuration = (iso: string) => {
  const m = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!m) return '';
  const h = m[1] ? `${m[1]}:` : '';
  const min = (m[2] || '0').padStart(h ? 2 : 1, '0');
  const sec = (m[3] || '0').padStart(2, '0');
  return `${h}${min}:${sec}`;
};

const formatViews = (count: string) => {
  const n = parseInt(count);
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M views`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K views`;
  return `${n} views`;
};

// ── Video education categories ──
const videoCategories = [
  { label: 'All Education', value: 'all', icon: Video, query: 'South Africa CAPS education lessons curriculum' },
  { label: 'Primary School', value: 'primary', icon: School, query: 'South Africa CAPS primary school Grade lessons curriculum' },
  { label: 'High School', value: 'high', icon: GraduationCap, query: 'South Africa CAPS matric high school Grade lessons curriculum' },
  { label: 'TVET College', value: 'tvet', icon: Building2, query: 'South Africa TVET NATED NCV college lessons education' },
];

// ── 1-week localStorage cache helpers ──
const CACHE_TTL = 7 * 24 * 60 * 60 * 1000; // 7 days in ms

function getCachedData<T>(key: string): { data: T; nextPageToken?: string | null } | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Date.now() - parsed.ts > CACHE_TTL) { localStorage.removeItem(key); return null; }
    return { data: parsed.data, nextPageToken: parsed.nextPageToken ?? null };
  } catch { return null; }
}

function setCachedData<T>(key: string, data: T, nextPageToken?: string | null) {
  try {
    localStorage.setItem(key, JSON.stringify({ data, nextPageToken, ts: Date.now() }));
  } catch { /* storage full — ignore */ }
}

// ── Skills course categories ──
const courseCategories = [
  { label: 'All Skills', value: 'all', icon: GraduationCap, query: 'full course tutorial for beginners' },
  { label: 'Coding & IT', value: 'coding', icon: Code, query: 'programming coding full course tutorial for beginners' },
  { label: 'Digital Skills', value: 'digital', icon: Monitor, query: 'digital skills computer literacy full course' },
  { label: 'Business', value: 'business', icon: Briefcase, query: 'business management entrepreneurship full course' },
  { label: 'Creative', value: 'creative', icon: Palette, query: 'graphic design creative skills full course tutorial' },
  { label: 'Career Skills', value: 'career', icon: Lightbulb, query: 'career skills job interview CV resume course' },
  { label: 'Life Skills', value: 'life', icon: Heart, query: 'life skills personal development full course' },
];

const ResearchCentre = () => {
  const [activeTab, setActiveTab] = useState<'videos' | 'courses' | 'textbooks' | 'past_exams' | 'live_classes'>('videos');
  const { role, user, school } = useAuth();
  const navigate = useNavigate();
  const canUpload = role === 'admin' || role === 'system_engineer';
  const isAdmin = role === 'admin' || role === 'system_engineer';

  // ── Live Classes ──
  const { data: sessions, loading: sessionsLoading } = useClassroomSessions();
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [scheduleForm, setScheduleForm] = useState({ title: '', subject: '', grade: '', description: '', scheduledAt: '' });
  const [scheduling, setScheduling] = useState(false);
  const [deleteSessionId, setDeleteSessionId] = useState<string | null>(null);

  const handleScheduleSubmit = async () => {
    if (!scheduleForm.title || !scheduleForm.subject || !scheduleForm.grade) return;
    setScheduling(true);
    const { error } = await supabase.from('classroom_sessions').insert({
      school_id: school?.id ?? null,
      teacher_id: user?.id ?? null,
      teacher_name: user?.name || user?.email || '',
      grade: scheduleForm.grade,
      subject: scheduleForm.subject,
      title: scheduleForm.title,
      description: scheduleForm.description || null,
      scheduled_at: scheduleForm.scheduledAt ? new Date(scheduleForm.scheduledAt).toISOString() : null,
      status: 'scheduled',
      board_state: [],
    });
    setScheduling(false);
    if (error) { toast.error('Could not schedule class'); return; }
    toast.success('Class scheduled!');
    setScheduleOpen(false);
    setScheduleForm({ title: '', subject: '', grade: '', description: '', scheduledAt: '' });
  };

  const handleDeleteSession = async (id: string) => {
    const { error } = await supabase.from('classroom_sessions').delete().eq('id', id);
    if (error) { toast.error('Could not delete session'); return; }
    toast.success('Session deleted.');
    setDeleteSessionId(null);
  };

  // ── Textbooks & Past Exams ──
  const { resources: textbooks, loading: textbooksLoading, upload: uploadTextbook, remove: removeTextbook } = useResources('textbook');
  const { resources: pastExams, loading: examsLoading, upload: uploadExam, remove: removeExam } = useResources('past_exam');
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadType, setUploadType] = useState<'textbook' | 'past_exam'>('textbook');
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadMeta, setUploadMeta] = useState({ title: '', subject: '', grade: '', year: '', description: '' });
  const [uploading, setUploading] = useState(false);
  const [resourceSearch, setResourceSearch] = useState('');
  const [resourceSubject, setResourceSubject] = useState('');
  const [resourceGrade, setResourceGrade] = useState('');
  const uploadFileRef = useRef<HTMLInputElement>(null);

  const openUploadDialog = (type: 'textbook' | 'past_exam') => {
    setUploadType(type);
    setUploadFile(null);
    setUploadMeta({ title: '', subject: '', grade: '', year: '', description: '' });
    setUploadOpen(true);
  };

  const handleUploadSubmit = async () => {
    if (!uploadFile || !uploadMeta.title || !uploadMeta.subject || !uploadMeta.grade) return;
    setUploading(true);
    try {
      const fn = uploadType === 'textbook' ? uploadTextbook : uploadExam;
      await fn(uploadFile, uploadMeta);
      setUploadOpen(false);
      toast.success(`${uploadType === 'textbook' ? 'Textbook' : 'Exam paper'} uploaded successfully`);
    } catch (err) {
      console.error('Upload failed:', err);
      toast.error('Upload failed — please try again');
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteResource = async (title: string, id: string, fileUrl: string, removeFn: (id: string, fileUrl: string) => Promise<void>) => {
    try {
      await removeFn(id, fileUrl);
      toast.success(`"${title}" deleted successfully`);
    } catch (err) {
      console.error('Delete failed:', err);
      toast.error('Failed to delete — please try again');
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes >= 1_048_576) return `${(bytes / 1_048_576).toFixed(1)} MB`;
    if (bytes >= 1024) return `${(bytes / 1024).toFixed(0)} KB`;
    return `${bytes} B`;
  };

  const filterResources = (list: EducationalResource[]) =>
    list.filter(r => {
      const q = resourceSearch.toLowerCase();
      const matchSearch = !q || r.title.toLowerCase().includes(q) || r.subject.toLowerCase().includes(q) || r.description.toLowerCase().includes(q);
      const matchSubject = !resourceSubject || r.subject === resourceSubject;
      const matchGrade = !resourceGrade || r.grade === resourceGrade;
      return matchSearch && matchSubject && matchGrade;
    });

  // ── Video state ──
  const [videoCategory, setVideoCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('');
  const [selectedGrade, setSelectedGrade] = useState('');
  const [videos, setVideos] = useState<YouTubeVideo[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [activeVideo, setActiveVideo] = useState<YouTubeVideo | null>(null);
  const [nextPageToken, setNextPageToken] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);

  // ── Courses state ──
  const [courseCategory, setCourseCategory] = useState('all');
  const [courseSearch, setCourseSearch] = useState('');
  const [playlists, setPlaylists] = useState<YouTubePlaylist[]>([]);
  const [coursesLoading, setCoursesLoading] = useState(false);
  const [coursesSearched, setCoursesSearched] = useState(false);
  const [coursesNextPageToken, setCoursesNextPageToken] = useState<string | null>(null);
  const [coursesLoadingMore, setCoursesLoadingMore] = useState(false);
  const [activePlaylist, setActivePlaylist] = useState<YouTubePlaylist | null>(null);
  const [playlistItems, setPlaylistItems] = useState<PlaylistItem[]>([]);
  const [playlistItemsLoading, setPlaylistItemsLoading] = useState(false);
  const [activeLesson, setActiveLesson] = useState<PlaylistItem | null>(null);

  // ── Video logic ──
  const buildQuery = useCallback(() => {
    const parts: string[] = [];
    if (search.trim()) parts.push(search.trim());
    if (selectedSubject) parts.push(selectedSubject);
    if (selectedGrade) {
      const g = selectedGrade;
      if (['R','1','2','3','4','5','6','7','8','9','10','11','12'].includes(g)) {
        parts.push(`Grade ${g}`);
      } else {
        parts.push(g);
      }
    }
    if (!parts.length) parts.push('South Africa education CAPS curriculum');
    parts.push('South Africa CAPS education lesson');
    return parts.join(' ');
  }, [search, selectedSubject, selectedGrade]);

  const fetchVideoDetails = async (ids: string[]): Promise<Record<string, { viewCount: string; duration: string }>> => {
    if (!ids.length) return {};
    const url = `https://www.googleapis.com/youtube/v3/videos?part=statistics,contentDetails&id=${ids.join(',')}&key=${encodeURIComponent(API_KEY)}`;
    const res = await fetch(url);
    if (!res.ok) return {};
    const data = await res.json();
    const map: Record<string, { viewCount: string; duration: string }> = {};
    for (const item of data.items || []) {
      map[item.id] = {
        viewCount: item.statistics?.viewCount || '0',
        duration: item.contentDetails?.duration || '',
      };
    }
    return map;
  };

  const searchVideos = async (pageToken?: string, overrideQuery?: string, maxResults = 12, cacheKey?: string) => {
    const isLoadMore = !!pageToken;

    // Check cache for initial loads (not load-more)
    if (!isLoadMore && cacheKey) {
      const cached = getCachedData<YouTubeVideo[]>(`snet_vid_${cacheKey}`);
      if (cached) {
        setVideos(cached.data);
        setNextPageToken(cached.nextPageToken ?? null);
        setSearched(true);
        return;
      }
    }

    if (isLoadMore) setLoadingMore(true); else setLoading(true);
    try {
      const q = overrideQuery || buildQuery();
      let url = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=${maxResults}&q=${encodeURIComponent(q)}&key=${encodeURIComponent(API_KEY)}&safeSearch=strict&relevanceLanguage=en&videoCategoryId=27`;
      if (pageToken) url += `&pageToken=${pageToken}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error('YouTube API error');
      const data = await res.json();
      const ids = (data.items || []).map((item: any) => item.id.videoId).filter(Boolean);
      const details = await fetchVideoDetails(ids);
      const newVideos: YouTubeVideo[] = (data.items || [])
        .filter((item: any) => item.id.videoId)
        .map((item: any) => ({
          id: item.id.videoId,
          title: item.snippet.title,
          description: item.snippet.description,
          thumbnail: item.snippet.thumbnails.high?.url || item.snippet.thumbnails.medium?.url || item.snippet.thumbnails.default?.url,
          channelTitle: item.snippet.channelTitle,
          publishedAt: item.snippet.publishedAt,
          viewCount: details[item.id.videoId]?.viewCount,
          duration: details[item.id.videoId]?.duration,
        }));
      setNextPageToken(data.nextPageToken || null);
      const allVideos = isLoadMore ? [...videos, ...newVideos] : newVideos;
      if (isLoadMore) { setVideos(allVideos); }
      else {
        setVideos(newVideos);
        if (cacheKey) setCachedData(`snet_vid_${cacheKey}`, newVideos, data.nextPageToken || null);
      }
      setSearched(true);
    } catch {
      setVideos(isLoadMore ? videos : []);
      setSearched(true);
    } finally { setLoading(false); setLoadingMore(false); }
  };

  const handleVideoSearch = (e: React.FormEvent) => { e.preventDefault(); searchVideos(); };

  const handleVideoCategoryClick = (cat: typeof videoCategories[0]) => {
    setVideoCategory(cat.value);
    setSearch('');
    setSelectedSubject('');
    setSelectedGrade('');
    searchVideos(undefined, cat.query, 12, cat.value);
  };

  const didLoad = useRef(false);
  useEffect(() => {
    if (didLoad.current) return;
    didLoad.current = true;
    searchVideos(undefined, 'South Africa CAPS education lessons curriculum', 12, 'all');
  }, []);

  // ── Courses logic ──
  const searchCourses = async (pageToken?: string, overrideQuery?: string, cacheKey?: string) => {
    const isLoadMore = !!pageToken;

    // Check cache for initial loads
    if (!isLoadMore && cacheKey) {
      const cached = getCachedData<YouTubePlaylist[]>(`snet_crs_${cacheKey}`);
      if (cached) {
        setPlaylists(cached.data);
        setCoursesNextPageToken(cached.nextPageToken ?? null);
        setCoursesSearched(true);
        return;
      }
    }

    if (isLoadMore) setCoursesLoadingMore(true); else setCoursesLoading(true);
    try {
      const q = overrideQuery || (courseSearch.trim() || 'full course tutorial for beginners');
      let url = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=playlist&maxResults=12&q=${encodeURIComponent(q)}&key=${encodeURIComponent(API_KEY)}&safeSearch=strict&relevanceLanguage=en`;
      if (pageToken) url += `&pageToken=${pageToken}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error('YouTube API error');
      const data = await res.json();
      const playlistIds = (data.items || []).map((item: any) => item.id.playlistId).filter(Boolean);

      // Fetch playlist details for item counts
      let details: Record<string, { itemCount: number }> = {};
      if (playlistIds.length) {
        const detailRes = await fetch(`https://www.googleapis.com/youtube/v3/playlists?part=contentDetails&id=${playlistIds.join(',')}&key=${encodeURIComponent(API_KEY)}`);
        if (detailRes.ok) {
          const detailData = await detailRes.json();
          for (const item of detailData.items || []) {
            details[item.id] = { itemCount: item.contentDetails?.itemCount || 0 };
          }
        }
      }

      const newPlaylists: YouTubePlaylist[] = (data.items || [])
        .filter((item: any) => item.id.playlistId)
        .map((item: any) => ({
          id: item.id.playlistId,
          title: item.snippet.title,
          description: item.snippet.description,
          thumbnail: item.snippet.thumbnails.high?.url || item.snippet.thumbnails.medium?.url || item.snippet.thumbnails.default?.url,
          channelTitle: item.snippet.channelTitle,
          itemCount: details[item.id.playlistId]?.itemCount || 0,
          publishedAt: item.snippet.publishedAt,
        }));
      setCoursesNextPageToken(data.nextPageToken || null);
      if (isLoadMore) { setPlaylists(prev => [...prev, ...newPlaylists]); }
      else {
        setPlaylists(newPlaylists);
        if (cacheKey) setCachedData(`snet_crs_${cacheKey}`, newPlaylists, data.nextPageToken || null);
      }
      setCoursesSearched(true);
    } catch {
      setPlaylists(isLoadMore ? playlists : []);
      setCoursesSearched(true);
    } finally { setCoursesLoading(false); setCoursesLoadingMore(false); }
  };

  const openPlaylist = async (playlist: YouTubePlaylist) => {
    setActivePlaylist(playlist);
    setActiveLesson(null);
    setPlaylistItemsLoading(true);
    try {
      const url = `https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&maxResults=50&playlistId=${encodeURIComponent(playlist.id)}&key=${encodeURIComponent(API_KEY)}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error('Playlist items error');
      const data = await res.json();
      const items: PlaylistItem[] = (data.items || [])
        .filter((item: any) => item.snippet?.resourceId?.videoId)
        .map((item: any) => ({
          id: item.id,
          videoId: item.snippet.resourceId.videoId,
          title: item.snippet.title,
          thumbnail: item.snippet.thumbnails?.medium?.url || item.snippet.thumbnails?.default?.url || '',
          position: item.snippet.position,
        }));
      setPlaylistItems(items);
      if (items.length > 0) setActiveLesson(items[0]);
    } catch {
      setPlaylistItems([]);
    } finally { setPlaylistItemsLoading(false); }
  };

  const handleCourseSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setActivePlaylist(null);
    searchCourses();
  };

  const handleCourseCategoryClick = (cat: typeof courseCategories[0]) => {
    setCourseCategory(cat.value);
    setCourseSearch('');
    setActivePlaylist(null);
    searchCourses(undefined, cat.query, cat.value);
  };

  const didLoadCourses = useRef(false);
  useEffect(() => {
    if (activeTab !== 'courses' || didLoadCourses.current) return;
    didLoadCourses.current = true;
    searchCourses(undefined, 'full course tutorial for beginners', 'all');
  }, [activeTab]);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Research Centre</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Educational videos and skills courses</p>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 border-b border-border">
          <button
            onClick={() => setActiveTab('videos')}
            className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
              activeTab === 'videos' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <Video size={16} /> Videos
          </button>
          <button
            onClick={() => setActiveTab('courses')}
            className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
              activeTab === 'courses' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <GraduationCap size={16} /> Skills Courses
          </button>
          <button
            onClick={() => { setActiveTab('textbooks'); setResourceSearch(''); setResourceSubject(''); setResourceGrade(''); }}
            className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
              activeTab === 'textbooks' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <BookOpen size={16} /> Textbooks
          </button>
          <button
            onClick={() => { setActiveTab('past_exams'); setResourceSearch(''); setResourceSubject(''); setResourceGrade(''); }}
            className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
              activeTab === 'past_exams' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <FileText size={16} /> Past Exams
          </button>
          <button
            onClick={() => setActiveTab('live_classes')}
            className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
              activeTab === 'live_classes' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <MonitorPlay size={16} /> Live Classes
            {sessions.some(s => s.status === 'live') && (
              <span className="ml-1 flex items-center gap-1 text-[10px] font-bold text-white bg-emerald-500 px-1.5 py-0.5 rounded-full leading-none">LIVE</span>
            )}
          </button>
        </div>

        {/* ═══════ VIDEOS TAB ═══════ */}
        {activeTab === 'videos' && (
          <>
            {/* Education category pills */}
            <div className="flex flex-wrap gap-2">
              {videoCategories.map(cat => (
                <button
                  key={cat.value}
                  onClick={() => handleVideoCategoryClick(cat)}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-sm font-medium border transition-colors ${
                    videoCategory === cat.value
                      ? 'bg-primary text-primary-foreground border-primary'
                      : 'bg-card border-border text-foreground hover:border-primary/40'
                  }`}
                >
                  <cat.icon size={14} /> {cat.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleVideoSearch} className="flex flex-wrap gap-3">
              <div className="relative flex-1 min-w-[200px] max-w-md">
                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search educational videos..." className="lumina-input pl-9 py-2" />
              </div>
              <select value={selectedSubject} onChange={e => setSelectedSubject(e.target.value)} className="lumina-input w-auto py-2">
                <option value="">All Subjects</option>
                {subjects.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
              <select value={selectedGrade} onChange={e => setSelectedGrade(e.target.value)} className="lumina-input w-auto py-2">
                <option value="">All Grades</option>
                <optgroup label="Primary School">
                  {['R','1','2','3','4','5','6','7'].map(g => <option key={g} value={g}>Grade {g}</option>)}
                </optgroup>
                <optgroup label="High School">
                  {['8','9','10','11','12'].map(g => <option key={g} value={g}>Grade {g}</option>)}
                </optgroup>
                <optgroup label="TVET NATED">
                  {['N1','N2','N3','N4','N5','N6'].map(g => <option key={g} value={g}>{g}</option>)}
                </optgroup>
                <optgroup label="TVET NCV">
                  {['NCV L2','NCV L3','NCV L4'].map(g => <option key={g} value={g}>{g}</option>)}
                </optgroup>
              </select>
              <button type="submit" disabled={loading} className="lumina-btn-primary px-5 py-2">
                {loading ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />}
                <span className="ml-1.5">Search</span>
              </button>
            </form>

            {activeVideo && (
              <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setActiveVideo(null)}>
                <div className="bg-card rounded-xl w-full max-w-4xl overflow-hidden shadow-2xl" onClick={e => e.stopPropagation()}>
                  <div className="flex items-center justify-between p-3 border-b border-border">
                    <h3 className="text-sm font-semibold text-foreground truncate pr-4">{activeVideo.title}</h3>
                    <div className="flex items-center gap-2">
                      <a href={`https://www.youtube.com/watch?v=${activeVideo.id}`} target="_blank" rel="noopener noreferrer" className="text-xs text-muted-foreground hover:text-primary flex items-center gap-1">
                        YouTube
                      </a>
                      <button onClick={() => setActiveVideo(null)} className="p-1 rounded hover:bg-muted/50 text-muted-foreground"><X size={18} /></button>
                    </div>
                  </div>
                  <div className="aspect-video">
                    <iframe src={`https://www.youtube-nocookie.com/embed/${activeVideo.id}?autoplay=1&rel=0`} title={activeVideo.title} className="w-full h-full" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen />
                  </div>
                  <div className="p-4">
                    <p className="text-xs text-muted-foreground">{activeVideo.channelTitle}</p>
                    <p className="text-sm text-foreground/80 mt-1 line-clamp-2">{activeVideo.description}</p>
                  </div>
                </div>
              </div>
            )}

            {loading && <div className="flex items-center justify-center h-64"><Loader2 className="animate-spin text-primary" size={32} /></div>}

            {searched && !loading && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {videos.map(video => (
                    <div key={video.id} onClick={() => setActiveVideo(video)} className="lumina-card overflow-hidden cursor-pointer hover:shadow-lg hover:border-primary/30 transition-all group">
                      <div className="relative aspect-video bg-muted">
                        <img src={video.thumbnail} alt={video.title} className="w-full h-full object-cover" loading="lazy" />
                        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center">
                          <div className="w-12 h-12 rounded-full bg-primary/90 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-lg">
                            <Play size={20} className="text-primary-foreground ml-0.5" />
                          </div>
                        </div>
                        {video.duration && (
                          <span className="absolute bottom-1.5 right-1.5 bg-black/80 text-white text-[11px] px-1.5 py-0.5 rounded font-medium">{formatDuration(video.duration)}</span>
                        )}
                      </div>
                      <div className="p-3">
                        <h3 className="text-sm font-semibold text-foreground line-clamp-2 leading-snug">{video.title}</h3>
                        <p className="text-xs text-muted-foreground mt-1.5">{video.channelTitle}</p>
                        <div className="flex items-center gap-3 mt-1.5 text-[11px] text-muted-foreground">
                          {video.viewCount && <span className="flex items-center gap-1"><Eye size={11} /> {formatViews(video.viewCount)}</span>}
                          <span className="flex items-center gap-1"><Clock size={11} /> {new Date(video.publishedAt).toLocaleDateString()}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                {videos.length === 0 && <div className="text-center py-16"><p className="text-muted-foreground">No videos found. Try adjusting your search terms.</p></div>}
                {nextPageToken && videos.length > 0 && (
                  <div className="text-center pt-2">
                    <button onClick={() => searchVideos(nextPageToken)} disabled={loadingMore} className="lumina-btn-outline px-6 py-2">
                      {loadingMore ? <Loader2 size={16} className="animate-spin mr-1.5" /> : null} Load More
                    </button>
                  </div>
                )}
              </>
            )}
          </>
        )}

        {/* ═══════ SKILLS COURSES TAB ═══════ */}
        {activeTab === 'courses' && (
          <>
            {/* Course player view */}
            {activePlaylist ? (
              <div className="space-y-4">
                <button onClick={() => { setActivePlaylist(null); setActiveLesson(null); }} className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
                  <ChevronLeft size={16} /> Back to courses
                </button>

                <div className="flex flex-col lg:flex-row gap-4">
                  {/* Video player */}
                  <div className="flex-1">
                    {activeLesson ? (
                      <>
                        <div className="aspect-video rounded-lg overflow-hidden bg-black">
                          <iframe
                            src={`https://www.youtube-nocookie.com/embed/${activeLesson.videoId}?autoplay=1&rel=0`}
                            title={activeLesson.title}
                            className="w-full h-full"
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                            allowFullScreen
                          />
                        </div>
                        <h3 className="text-base font-semibold text-foreground mt-3">{activeLesson.title}</h3>
                        <p className="text-xs text-muted-foreground mt-0.5">Lesson {activeLesson.position + 1} of {playlistItems.length} &middot; {activePlaylist.channelTitle}</p>
                      </>
                    ) : (
                      <div className="aspect-video rounded-lg bg-muted flex items-center justify-center">
                        <p className="text-muted-foreground">Select a lesson to start</p>
                      </div>
                    )}
                  </div>

                  {/* Lesson list sidebar */}
                  <div className="lg:w-80 shrink-0">
                    <div className="lumina-card p-0 overflow-hidden">
                      <div className="p-3 border-b border-border">
                        <h4 className="text-sm font-semibold text-foreground">{activePlaylist.title}</h4>
                        <p className="text-[11px] text-muted-foreground mt-0.5">{playlistItems.length} lessons</p>
                      </div>
                      {playlistItemsLoading ? (
                        <div className="flex items-center justify-center py-12"><Loader2 className="animate-spin text-primary" size={24} /></div>
                      ) : (
                        <div className="max-h-[60vh] overflow-y-auto">
                          {playlistItems.map((item, idx) => (
                            <button
                              key={item.id}
                              onClick={() => setActiveLesson(item)}
                              className={`w-full text-left flex items-center gap-3 p-2.5 border-b border-border/50 transition-colors ${
                                activeLesson?.id === item.id ? 'bg-primary/10' : 'hover:bg-muted/50'
                              }`}
                            >
                              <span className={`text-[11px] w-5 text-center shrink-0 font-medium ${
                                activeLesson?.id === item.id ? 'text-primary' : 'text-muted-foreground'
                              }`}>{idx + 1}</span>
                              {item.thumbnail && (
                                <img src={item.thumbnail} alt="" className="w-16 h-9 object-cover rounded shrink-0" loading="lazy" />
                              )}
                              <span className={`text-xs line-clamp-2 leading-snug ${
                                activeLesson?.id === item.id ? 'text-primary font-medium' : 'text-foreground'
                              }`}>{item.title}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <>
                {/* Category pills */}
                <div className="flex flex-wrap gap-2">
                  {courseCategories.map(cat => (
                    <button
                      key={cat.value}
                      onClick={() => handleCourseCategoryClick(cat)}
                      className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-sm font-medium border transition-colors ${
                        courseCategory === cat.value
                          ? 'bg-primary text-primary-foreground border-primary'
                          : 'bg-card border-border text-foreground hover:border-primary/40'
                      }`}
                    >
                      <cat.icon size={14} /> {cat.label}
                    </button>
                  ))}
                </div>

                {/* Search */}
                <form onSubmit={handleCourseSearch} className="flex flex-wrap gap-3">
                  <div className="relative flex-1 min-w-[200px] max-w-md">
                    <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                    <input value={courseSearch} onChange={e => setCourseSearch(e.target.value)} placeholder="Search for courses (e.g. Python, Excel, Marketing)..." className="lumina-input pl-9 py-2" />
                  </div>
                  <button type="submit" disabled={coursesLoading} className="lumina-btn-primary px-5 py-2">
                    {coursesLoading ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />}
                    <span className="ml-1.5">Search</span>
                  </button>
                </form>

                {coursesLoading && <div className="flex items-center justify-center h-64"><Loader2 className="animate-spin text-primary" size={32} /></div>}

                {coursesSearched && !coursesLoading && (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                      {playlists.map(pl => (
                        <div
                          key={pl.id}
                          onClick={() => openPlaylist(pl)}
                          className="lumina-card overflow-hidden cursor-pointer hover:shadow-lg hover:border-primary/30 transition-all group"
                        >
                          <div className="relative aspect-video bg-muted">
                            <img src={pl.thumbnail} alt={pl.title} className="w-full h-full object-cover" loading="lazy" />
                            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center">
                              <div className="w-12 h-12 rounded-full bg-primary/90 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-lg">
                                <Play size={20} className="text-primary-foreground ml-0.5" />
                              </div>
                            </div>
                            <span className="absolute bottom-1.5 right-1.5 bg-black/80 text-white text-[11px] px-2 py-0.5 rounded font-medium flex items-center gap-1">
                              <ListVideo size={11} /> {pl.itemCount} lessons
                            </span>
                          </div>
                          <div className="p-3">
                            <h3 className="text-sm font-semibold text-foreground line-clamp-2 leading-snug">{pl.title}</h3>
                            <p className="text-xs text-muted-foreground mt-1.5">{pl.channelTitle}</p>
                            {pl.description && <p className="text-xs text-foreground/60 mt-1 line-clamp-2">{pl.description}</p>}
                            <div className="flex items-center gap-3 mt-2 text-[11px] text-muted-foreground">
                              <span className="flex items-center gap-1"><ListVideo size={11} /> {pl.itemCount} lessons</span>
                              <span className="flex items-center gap-1"><Clock size={11} /> {new Date(pl.publishedAt).toLocaleDateString()}</span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    {playlists.length === 0 && <div className="text-center py-16"><p className="text-muted-foreground">No courses found. Try a different search term.</p></div>}

                    {coursesNextPageToken && playlists.length > 0 && (
                      <div className="text-center pt-2">
                        <button onClick={() => searchCourses(coursesNextPageToken)} disabled={coursesLoadingMore} className="lumina-btn-outline px-6 py-2">
                          {coursesLoadingMore ? <Loader2 size={16} className="animate-spin mr-1.5" /> : null} Load More
                        </button>
                      </div>
                    )}
                  </>
                )}

                {!coursesSearched && !coursesLoading && (
                  <div className="text-center py-16">
                    <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                      <GraduationCap size={28} className="text-primary" />
                    </div>
                    <h2 className="text-lg font-semibold text-foreground">Skills Courses</h2>
                    <p className="text-sm text-muted-foreground mt-1 max-w-md mx-auto">
                      Browse free courses in coding, business, digital skills and more. Click a course to start learning.
                    </p>
                  </div>
                )}
              </>
            )}
          </>
        )}

        {/* ═══════ TEXTBOOKS / PAST EXAMS TAB ═══════ */}
        {(activeTab === 'textbooks' || activeTab === 'past_exams') && (() => {
          const isTextbooks = activeTab === 'textbooks';
          const allItems = isTextbooks ? textbooks : pastExams;
          const hasFilter = !!(resourceSearch.trim() || resourceSubject || resourceGrade);
          const items = hasFilter ? filterResources(allItems) : [];
          const isLoading = isTextbooks ? textbooksLoading : examsLoading;
          const removeFn = isTextbooks ? removeTextbook : removeExam;
          const label = isTextbooks ? 'Textbook' : 'Past Exam Paper';
          const Icon = isTextbooks ? BookOpen : FileText;

          // Gather unique subjects from the resource list for filters
          const uniqueSubjects = [...new Set(allItems.map(r => r.subject).filter(Boolean))].sort();

          return (
            <>
              {/* Header row */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-3 flex-1">
                  <div className="relative flex-1 min-w-[200px] max-w-sm">
                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
                    <input
                      value={resourceSearch}
                      onChange={e => setResourceSearch(e.target.value)}
                      placeholder={`Search ${label.toLowerCase()}s...`}
                      className="lumina-input !pl-9 text-sm py-1.5"
                    />
                  </div>
                  <div className="relative max-w-[200px]">
                    <input
                      list="resource-subject-filter-list"
                      value={resourceSubject}
                      onChange={e => setResourceSubject(e.target.value)}
                      placeholder="All Subjects"
                      className="lumina-input text-sm py-1.5 w-full"
                    />
                    <datalist id="resource-subject-filter-list">
                      {[...new Set([...uniqueSubjects, ...ALL_SA_SUBJECTS])].sort().map(s => (
                        <option key={s} value={s} />
                      ))}
                    </datalist>
                    {resourceSubject && (
                      <button onClick={() => setResourceSubject('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground" type="button">
                        <X size={12} />
                      </button>
                    )}
                  </div>
                  <select value={resourceGrade} onChange={e => setResourceGrade(e.target.value)} className="lumina-input max-w-[160px] text-sm py-1.5">
                    <option value="">All Grades</option>
                    <optgroup label="Primary School">
                      {['R','1','2','3','4','5','6','7'].map(g => <option key={g} value={g}>Grade {g}</option>)}
                    </optgroup>
                    <optgroup label="High School">
                      {['8','9','10','11','12'].map(g => <option key={g} value={g}>Grade {g}</option>)}
                    </optgroup>
                    <optgroup label="TVET NATED">
                      {['N1','N2','N3','N4','N5','N6'].map(g => <option key={g} value={g}>{g}</option>)}
                    </optgroup>
                    <optgroup label="TVET NCV">
                      {['NCV L2','NCV L3','NCV L4'].map(g => <option key={g} value={g}>{g}</option>)}
                    </optgroup>
                  </select>
                </div>
                {canUpload && (
                  <button type="button" onClick={() => openUploadDialog(isTextbooks ? 'textbook' : 'past_exam')} className="lumina-btn-primary text-sm">
                    <Plus size={15} /> Upload {label}
                  </button>
                )}
              </div>

              {/* Stats */}
              <div className="flex items-center gap-4 text-sm text-muted-foreground">
                <span className="flex items-center gap-1.5"><Icon size={14} className="text-primary" /> {allItems.length} {label.toLowerCase()}{allItems.length !== 1 ? 's' : ''} available</span>
                {hasFilter && items.length !== allItems.length && <span>· Showing {items.length}</span>}
              </div>

              {/* Loading */}
              {isLoading && <div className="flex items-center justify-center h-48"><Loader2 className="animate-spin text-primary" size={32} /></div>}

              {/* No filter active — search prompt */}
              {!isLoading && !hasFilter && (
                <div className="text-center py-20">
                  <div className={`w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4 ${isTextbooks ? 'bg-blue-500/10' : 'bg-amber-500/10'}`}>
                    <Search size={28} className={isTextbooks ? 'text-blue-500' : 'text-amber-500'} />
                  </div>
                  <h2 className="text-lg font-bold text-foreground">Search {label.toLowerCase()}s</h2>
                  <p className="text-sm text-muted-foreground mt-1 max-w-md mx-auto">
                    Use the search bar, pick a subject, or select a grade above to find {label.toLowerCase()}s.
                  </p>
                  {canUpload && (
                    <button type="button" onClick={() => openUploadDialog(isTextbooks ? 'textbook' : 'past_exam')} className="lumina-btn-primary text-sm mt-5 mx-auto">
                      <Plus size={15} /> Upload {label}
                    </button>
                  )}
                </div>
              )}

              {/* Resource table grouped by subject */}
              {!isLoading && hasFilter && items.length > 0 && (() => {
                const grouped: Record<string, typeof items> = {};
                items.forEach(r => {
                  const key = r.subject || 'Uncategorised';
                  if (!grouped[key]) grouped[key] = [];
                  grouped[key].push(r);
                });
                const sortedSubjects = Object.keys(grouped).sort();

                return (
                  <div className="space-y-6">
                    {sortedSubjects.map(subject => (
                      <div key={subject} className="lumina-card overflow-hidden">
                        {/* Category header */}
                        <div className={`flex items-center gap-3 px-5 py-3 border-b border-border/60 ${isTextbooks ? 'bg-blue-500/5' : 'bg-amber-500/5'}`}>
                          <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${isTextbooks ? 'bg-blue-500/15 text-blue-600' : 'bg-amber-500/15 text-amber-600'}`}>
                            <Icon size={16} />
                          </div>
                          <h3 className="text-sm font-bold text-foreground">{subject}</h3>
                          <span className="ml-auto text-xs font-medium text-muted-foreground">{grouped[subject].length}</span>
                        </div>

                        {/* Table */}
                        <div className="overflow-x-auto">
                          <table className="w-full text-sm">
                            <thead>
                              <tr className="border-b border-border/50 bg-muted/30">
                                <th className="text-left text-xs font-semibold text-muted-foreground px-5 py-2.5 w-[40%]">Title</th>
                                <th className="text-left text-xs font-semibold text-muted-foreground px-4 py-2.5">Grade</th>
                                {!isTextbooks && <th className="text-left text-xs font-semibold text-muted-foreground px-4 py-2.5">Year</th>}
                                <th className="text-left text-xs font-semibold text-muted-foreground px-4 py-2.5">File</th>
                                <th className="text-left text-xs font-semibold text-muted-foreground px-4 py-2.5">Size</th>
                                <th className="text-right text-xs font-semibold text-muted-foreground px-5 py-2.5">Actions</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-border/40">
                              {grouped[subject].map(r => (
                                <tr key={r.id} className="hover:bg-muted/20 transition-colors group">
                                  {/* Title + description */}
                                  <td className="px-5 py-3 align-top">
                                    <div className="flex items-start gap-2.5">
                                      <div className={`w-8 h-8 rounded-lg flex-shrink-0 flex items-center justify-center mt-0.5 ${isTextbooks ? 'bg-blue-500/10 text-blue-500' : 'bg-amber-500/10 text-amber-500'}`}>
                                        {isTextbooks ? <BookOpen size={15} /> : <FileText size={15} />}
                                      </div>
                                      <div className="min-w-0">
                                        <span className="text-sm font-semibold text-foreground leading-snug block break-words">{r.title}</span>
                                        {r.description && <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{r.description}</p>}
                                      </div>
                                    </div>
                                  </td>
                                  {/* Grade */}
                                  <td className="px-4 py-3 align-top">
                                    <span className="lumina-badge-green text-[11px]">Grade {r.grade}</span>
                                  </td>
                                  {/* Year (exams only) */}
                                  {!isTextbooks && (
                                    <td className="px-4 py-3 align-top">
                                      {r.year ? <span className="lumina-badge-yellow text-[11px]">{r.year}</span> : <span className="text-xs text-muted-foreground">—</span>}
                                    </td>
                                  )}
                                  {/* File name */}
                                  <td className="px-4 py-3 align-top">
                                    <span className="text-xs text-muted-foreground truncate block max-w-[180px]" title={r.fileName}>{r.fileName}</span>
                                  </td>
                                  {/* Size */}
                                  <td className="px-4 py-3 align-top whitespace-nowrap">
                                    <span className="text-xs text-muted-foreground">{formatFileSize(r.fileSize)}</span>
                                  </td>
                                  {/* Actions */}
                                  <td className="px-5 py-3 align-top">
                                    <div className="flex items-center justify-end gap-1">
                                      <a
                                        href={r.fileUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-primary/10 text-primary hover:bg-primary/20 transition-colors"
                                        title="Download"
                                      >
                                        <Download size={13} /> Download
                                      </a>
                                      {canUpload && (
                                        <button
                                          type="button"
                                          onClick={() => handleDeleteResource(r.title, r.id, r.fileUrl, removeFn)}
                                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-destructive/10 text-destructive hover:bg-destructive/20 transition-colors"
                                          title="Delete"
                                        >
                                          <Trash2 size={13} />
                                        </button>
                                      )}
                                    </div>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })()}

              {/* No results for active search */}
              {!isLoading && hasFilter && items.length === 0 && (
                <div className="text-center py-16">
                  <div className="w-16 h-16 rounded-full bg-muted/60 flex items-center justify-center mx-auto mb-4">
                    <Search size={28} className="text-muted-foreground" />
                  </div>
                  <h2 className="text-lg font-semibold text-foreground">No {label.toLowerCase()}s found</h2>
                  <p className="text-sm text-muted-foreground mt-1 max-w-md mx-auto">
                    Try a different search term, subject, or grade.
                  </p>
                </div>
              )}
            </>
          );
        })()}

        {/* ═══════ LIVE CLASSES TAB ═══════ */}
        {activeTab === 'live_classes' && (
          <div className="space-y-5">
            {/* Header row */}
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div>
                <h2 className="text-base font-semibold text-foreground">Live Classroom Sessions</h2>
                <p className="text-xs text-muted-foreground mt-0.5">Interactive whiteboard classes scheduled for your school</p>
              </div>
              {isAdmin && (
                <button onClick={() => setScheduleOpen(true)} className="lumina-btn-primary flex items-center gap-2 text-sm px-4 py-2">
                  <Plus size={15} /> Schedule Class
                </button>
              )}
            </div>

            {sessionsLoading ? (
              <div className="flex items-center justify-center h-40"><Loader2 className="animate-spin text-primary" size={28} /></div>
            ) : sessions.length === 0 ? (
              <div className="lumina-card flex flex-col items-center justify-center py-16 text-center">
                <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-4">
                  <MonitorPlay size={28} className="text-primary" />
                </div>
                <h3 className="font-semibold text-foreground mb-1">No classes yet</h3>
                <p className="text-sm text-muted-foreground max-w-xs">
                  {isAdmin ? 'Schedule your first live whiteboard class.' : 'No live classes have been scheduled yet.'}
                </p>
                {isAdmin && (
                  <button onClick={() => setScheduleOpen(true)} className="lumina-btn-primary mt-4 flex items-center gap-2 text-sm px-5 py-2">
                    <Plus size={15} /> Schedule First Class
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {sessions.map(s => {
                  const statusStyle = {
                    scheduled: { bar: 'bg-blue-500', badge: 'bg-blue-500/10 text-blue-600 border-blue-500/20', label: 'Scheduled' },
                    live:      { bar: 'bg-emerald-500', badge: 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20', label: '● LIVE' },
                    ended:     { bar: 'bg-muted', badge: 'bg-muted/50 text-muted-foreground border-border', label: 'Ended' },
                  }[s.status];
                  return (
                    <div key={s.id} className="lumina-card overflow-hidden hover:shadow-md hover:border-primary/30 transition-all">
                      <div className={`h-1 w-full ${statusStyle.bar}`} />
                      <div className="p-4">
                        <div className="flex items-start justify-between gap-2 mb-2">
                          <div className="flex-1 min-w-0">
                            <h3 className="text-sm font-semibold text-foreground truncate">{s.title}</h3>
                            <p className="text-xs text-muted-foreground mt-0.5">{s.subject} · Grade {s.grade}</p>
                          </div>
                          <span className={`shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full border ${statusStyle.badge}`}>
                            {statusStyle.label}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 text-[11px] text-muted-foreground mb-1">
                          <PenLine size={11} /> {s.teacherName || 'Teacher'}
                        </div>
                        {s.scheduledAt && s.status === 'scheduled' && (
                          <div className="flex items-center gap-2 text-[11px] text-muted-foreground mb-1">
                            <CalendarClock size={11} /> {new Date(s.scheduledAt).toLocaleString('en-ZA', { dateStyle: 'medium', timeStyle: 'short' })}
                          </div>
                        )}
                        {s.startedAt && s.status !== 'scheduled' && (
                          <div className="flex items-center gap-2 text-[11px] text-muted-foreground mb-1">
                            <CheckCircle2 size={11} /> Started {new Date(s.startedAt).toLocaleTimeString('en-ZA', { hour: '2-digit', minute: '2-digit' })}
                          </div>
                        )}
                        {s.description && <p className="text-xs text-muted-foreground mt-1.5 line-clamp-2">{s.description}</p>}

                        <div className="flex gap-2 mt-3 pt-3 border-t border-border/50">
                          <button
                            onClick={() => navigate(`/classroom/${s.id}`)}
                            className={`flex-1 flex items-center justify-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg transition-colors
                              ${s.status === 'live' ? 'bg-emerald-500 text-white hover:bg-emerald-600' : s.status === 'ended' ? 'bg-muted text-muted-foreground hover:bg-muted/80' : 'bg-primary text-primary-foreground hover:bg-primary/90'}`}
                          >
                            {s.status === 'live' ? <><Play size={12} /> Join Now</> : s.status === 'ended' ? <><MonitorPlay size={12} /> View Board</> : <><MonitorPlay size={12} /> Enter Room</>}
                          </button>
                          {isAdmin && (
                            <button
                              onClick={() => setDeleteSessionId(s.id)}
                              className="p-1.5 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                              title="Delete session"
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ═══════ Schedule Class Dialog ═══════ */}
        {scheduleOpen && (
          <Dialog open onOpenChange={v => { if (!scheduling) setScheduleOpen(v); }}>
            <DialogContent className="max-w-md p-0 overflow-hidden">
              <div className="px-6 pt-6 pb-4 bg-gradient-to-br from-primary/10 via-primary/5 to-transparent border-b border-border">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-primary/15 flex items-center justify-center">
                    <MonitorPlay size={20} className="text-primary" />
                  </div>
                  <div>
                    <DialogTitle className="text-base font-bold text-foreground">Schedule Live Class</DialogTitle>
                    <DialogDescription className="text-xs mt-0.5">Set up a whiteboard classroom session</DialogDescription>
                  </div>
                </div>
              </div>
              <div className="px-6 py-5 space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">Title <span className="text-destructive">*</span></label>
                  <input value={scheduleForm.title} onChange={e => setScheduleForm(p => ({ ...p, title: e.target.value }))} placeholder="e.g. Algebra Introduction — Chapter 3" className="lumina-input text-sm py-2 w-full" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">Subject <span className="text-destructive">*</span></label>
                    <input value={scheduleForm.subject} onChange={e => setScheduleForm(p => ({ ...p, subject: e.target.value }))} placeholder="e.g. Mathematics" list="schedule-subjects" className="lumina-input text-sm py-2 w-full" />
                    <datalist id="schedule-subjects">{subjects.map(s => <option key={s} value={s} />)}</datalist>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">Grade <span className="text-destructive">*</span></label>
                    <select value={scheduleForm.grade} onChange={e => setScheduleForm(p => ({ ...p, grade: e.target.value }))} className="lumina-input text-sm py-2 w-full">
                      <option value="">Select grade</option>
                      {['R','1','2','3','4','5','6','7','8','9','10','11','12','N1','N2','N3','N4','N5','N6','NCV L2','NCV L3','NCV L4'].map(g => <option key={g} value={g}>{g.startsWith('N') ? g : `Grade ${g}`}</option>)}
                    </select>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">Scheduled Date & Time <span className="text-muted-foreground font-normal">(optional)</span></label>
                  <input type="datetime-local" value={scheduleForm.scheduledAt} onChange={e => setScheduleForm(p => ({ ...p, scheduledAt: e.target.value }))} className="lumina-input text-sm py-2 w-full" />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">Description <span className="text-muted-foreground font-normal">(optional)</span></label>
                  <textarea value={scheduleForm.description} onChange={e => setScheduleForm(p => ({ ...p, description: e.target.value }))} placeholder="What will you cover in this class?" rows={2} className="lumina-input text-sm py-2 w-full resize-none" />
                </div>
              </div>
              <div className="flex justify-end gap-2 px-6 pb-5">
                <button onClick={() => setScheduleOpen(false)} className="px-4 py-2 text-sm font-medium text-muted-foreground hover:text-foreground rounded-lg hover:bg-muted/50">Cancel</button>
                <button
                  onClick={handleScheduleSubmit}
                  disabled={scheduling || !scheduleForm.title || !scheduleForm.subject || !scheduleForm.grade}
                  className="lumina-btn-primary text-sm px-5 flex items-center gap-1.5"
                >
                  {scheduling ? <Loader2 size={14} className="animate-spin" /> : <CalendarClock size={14} />}
                  {scheduling ? 'Scheduling...' : 'Schedule Class'}
                </button>
              </div>
            </DialogContent>
          </Dialog>
        )}

        {/* ═══════ Delete Confirm Dialog ═══════ */}
        {deleteSessionId && (
          <Dialog open onOpenChange={v => { if (!v) setDeleteSessionId(null); }}>
            <DialogContent className="max-w-sm">
              <DialogHeader>
                <DialogTitle>Delete Session?</DialogTitle>
                <DialogDescription>This will permanently remove the classroom session and its saved board. This cannot be undone.</DialogDescription>
              </DialogHeader>
              <div className="flex justify-end gap-2 pt-2">
                <button onClick={() => setDeleteSessionId(null)} className="px-4 py-2 text-sm font-medium text-muted-foreground hover:text-foreground rounded-lg hover:bg-muted/50">Cancel</button>
                <button onClick={() => handleDeleteSession(deleteSessionId)} className="lumina-btn-destructive text-sm px-4 py-2">Delete</button>
              </div>
            </DialogContent>
          </Dialog>
        )}

        {/* ═══════ Upload Resource Dialog ═══════ */}
        {uploadOpen && (
        <Dialog open onOpenChange={v => { if (!uploading) setUploadOpen(v); }}>
          <DialogContent className="max-w-lg p-0 overflow-hidden">
            {/* Hero header */}
            <div className={`relative px-6 pt-6 pb-5 ${uploadType === 'textbook' ? 'bg-gradient-to-br from-blue-500/10 via-indigo-500/5 to-transparent' : 'bg-gradient-to-br from-amber-500/10 via-orange-500/5 to-transparent'}`}>
              <div className="flex items-center gap-3">
                <div className={`w-11 h-11 rounded-xl flex items-center justify-center shadow-sm ${uploadType === 'textbook' ? 'bg-blue-500/15 text-blue-600' : 'bg-amber-500/15 text-amber-600'}`}>
                  {uploadType === 'textbook' ? <BookOpen size={22} /> : <FileText size={22} />}
                </div>
                <div>
                  <DialogTitle className="text-base font-bold text-foreground">
                    Upload {uploadType === 'textbook' ? 'Textbook' : 'Past Exam Paper'}
                  </DialogTitle>
                  <DialogDescription className="text-xs mt-0.5">
                    Share with all learners
                  </DialogDescription>
                </div>
              </div>
            </div>

            <div className="px-6 pb-6 space-y-5">
              {/* Title */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">Title <span className="text-destructive">*</span></label>
                <input
                  value={uploadMeta.title}
                  onChange={e => setUploadMeta(p => ({ ...p, title: e.target.value }))}
                  placeholder={uploadType === 'textbook' ? 'e.g. Mathematics Grade 12 Textbook' : 'e.g. Mathematics Paper 1 — Nov 2024'}
                  className="lumina-input text-sm py-2 w-full"
                />
              </div>

              {/* Subject + Grade row */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">Subject <span className="text-destructive">*</span></label>
                  <input
                    list="upload-subject-suggestions"
                    value={uploadMeta.subject}
                    onChange={e => setUploadMeta(p => ({ ...p, subject: e.target.value }))}
                    placeholder="Type to search..."
                    className="lumina-input text-sm py-2 w-full"
                  />
                  <datalist id="upload-subject-suggestions">
                    {ALL_SA_SUBJECTS.filter(s => !uploadMeta.subject || s.toLowerCase().includes(uploadMeta.subject.toLowerCase())).map(s => (
                      <option key={s} value={s} />
                    ))}
                  </datalist>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">Grade <span className="text-destructive">*</span></label>
                  <select
                    value={uploadMeta.grade}
                    onChange={e => setUploadMeta(p => ({ ...p, grade: e.target.value }))}
                    className="lumina-input text-sm py-2 w-full"
                  >
                    <option value="">Select grade</option>
                    <optgroup label="Primary School">
                      {['R','1','2','3','4','5','6','7'].map(g => <option key={g} value={g}>Grade {g}</option>)}
                    </optgroup>
                    <optgroup label="High School">
                      {['8','9','10','11','12'].map(g => <option key={g} value={g}>Grade {g}</option>)}
                    </optgroup>
                    <optgroup label="TVET NATED">
                      {['N1','N2','N3','N4','N5','N6'].map(g => <option key={g} value={g}>{g}</option>)}
                    </optgroup>
                    <optgroup label="TVET NCV">
                      {['NCV L2','NCV L3','NCV L4'].map(g => <option key={g} value={g}>{g}</option>)}
                    </optgroup>
                  </select>
                </div>
              </div>

              {/* Year (past exams only) + Description */}
              <div className={uploadType === 'past_exam' ? 'grid grid-cols-[120px_1fr] gap-4' : ''}>
                {uploadType === 'past_exam' && (
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">Year</label>
                    <input
                      value={uploadMeta.year}
                      onChange={e => setUploadMeta(p => ({ ...p, year: e.target.value }))}
                      placeholder="e.g. 2025"
                      className="lumina-input text-sm py-2 w-full"
                      maxLength={4}
                    />
                  </div>
                )}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">Description</label>
                  <input
                    value={uploadMeta.description}
                    onChange={e => setUploadMeta(p => ({ ...p, description: e.target.value }))}
                    placeholder="Brief description (optional)"
                    className="lumina-input text-sm py-2 w-full"
                  />
                </div>
              </div>

              {/* File drop zone */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">File <span className="text-destructive">*</span></label>
                <input
                  ref={uploadFileRef}
                  type="file"
                  accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.epub"
                  className="hidden"
                  onChange={e => setUploadFile(e.target.files?.[0] ?? null)}
                />
                <button
                  type="button"
                  onClick={() => uploadFileRef.current?.click()}
                  className={`w-full rounded-xl border-2 border-dashed transition-all duration-200 cursor-pointer group ${
                    uploadFile
                      ? 'border-primary/40 bg-primary/5 hover:border-primary/60'
                      : 'border-border hover:border-primary/40 hover:bg-muted/30'
                  } py-5 flex flex-col items-center gap-2`}
                >
                  {uploadFile ? (
                    <>
                      <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                        <FileText size={20} className="text-primary" />
                      </div>
                      <div className="text-center">
                        <span className="text-sm font-medium text-foreground block">{uploadFile.name}</span>
                        <span className="text-[11px] text-muted-foreground">{formatFileSize(uploadFile.size)} · Click to change</span>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center group-hover:bg-primary/10 transition-colors">
                        <Upload size={20} className="text-muted-foreground group-hover:text-primary transition-colors" />
                      </div>
                      <div className="text-center">
                        <span className="text-sm font-medium text-foreground block">Click to choose file</span>
                        <span className="text-[11px] text-muted-foreground">PDF, Word, PowerPoint, Excel, EPUB</span>
                      </div>
                    </>
                  )}
                </button>
              </div>

              {/* Actions */}
              <div className="flex items-center justify-end gap-3 pt-2 border-t border-border/50">
                <button
                  type="button"
                  onClick={() => setUploadOpen(false)}
                  disabled={uploading}
                  className="px-4 py-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors rounded-lg hover:bg-muted/50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleUploadSubmit}
                  disabled={uploading || !uploadFile || !uploadMeta.title || !uploadMeta.subject || !uploadMeta.grade}
                  className="lumina-btn-primary text-sm px-5"
                >
                  {uploading ? (
                    <><Loader2 size={15} className="animate-spin" /> Uploading...</>
                  ) : (
                    <><Upload size={15} /> Upload {uploadType === 'textbook' ? 'Textbook' : 'Exam Paper'}</>
                  )}
                </button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
        )}
      </div>
    </DashboardLayout>
  );
};

export default ResearchCentre;
