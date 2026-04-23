import { Course } from '@/types';
import { BookOpen } from 'lucide-react';

interface CourseCardProps {
  course: Course;
  onClick?: () => void;
}

export const CourseCard = ({ course, onClick }: CourseCardProps) => (
  <div
    onClick={onClick}
    className="group lumina-card cursor-pointer hover:shadow-lumina-lg transition-all duration-300"
  >
    <div className="aspect-video bg-muted/50 flex items-center justify-center overflow-hidden relative">
      <div className="absolute inset-0 bg-gradient-to-br from-primary/10 to-accent/10" />
      <BookOpen size={32} className="text-primary/30" />
      {course.enrolled && course.progress > 0 && (
        <div className="absolute top-2 right-2 lumina-badge-yellow tabular-nums">
          {course.progress}%
        </div>
      )}
    </div>
    <div className="p-4">
      <span className="text-[10px] font-bold text-primary tracking-widest uppercase">
        Grade {course.grade} CAPS
      </span>
      <h3 className="font-bold text-foreground mt-1 text-sm line-clamp-1 group-hover:text-primary transition-colors">
        {course.title}
      </h3>
      <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{course.description}</p>
      <div className="mt-3">
        {course.enrolled ? (
          <div className="flex items-center gap-3">
            <div className="flex-1 lumina-progress-track">
              <div className="lumina-progress-bar" style={{ width: `${course.progress}%` }} />
            </div>
            <span className="text-xs font-mono text-muted-foreground tabular-nums">{course.progress}%</span>
          </div>
        ) : (
          <button className="lumina-btn-primary w-full text-xs py-2">Enrol Now</button>
        )}
      </div>
    </div>
  </div>
);
