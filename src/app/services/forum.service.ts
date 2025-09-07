import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, of } from 'rxjs';
import { HttpClient } from '@angular/common/http';
import { map } from 'rxjs/operators';
import { ForumPost, ForumReply, ForumCategory, ForumStats } from '../models/forum.model';

@Injectable({
  providedIn: 'root'
})
export class ForumService {
  private postsSubject = new BehaviorSubject<ForumPost[]>([]);
  public posts$ = this.postsSubject.asObservable();

  private categories: ForumCategory[] = [
    {
      id: 'academic',
      name: 'Academic Issues',
      description: 'Course registration, grades, faculty concerns',
      icon: 'school',
      postCount: 0,
      color: '#3498db'
    },
    {
      id: 'hostel',
      name: 'Hostel Problems',
      description: 'Room allocation, maintenance, facilities',
      icon: 'home',
      postCount: 0,
      color: '#e74c3c'
    },
    {
      id: 'cafeteria',
      name: 'Cafeteria Issues',
      description: 'Food quality, hygiene, service problems',
      icon: 'restaurant',
      postCount: 0,
      color: '#f39c12'
    },
    {
      id: 'transport',
      name: 'Transport Problems',
      description: 'Bus schedules, routes, vehicle conditions',
      icon: 'directions_bus',
      postCount: 0,
      color: '#9b59b6'
    },
    {
      id: 'facilities',
      name: 'Facilities',
      description: 'Library, labs, sports, infrastructure',
      icon: 'business',
      postCount: 0,
      color: '#1abc9c'
    },
    {
      id: 'general',
      name: 'General',
      description: 'Other issues and general discussions',
      icon: 'forum',
      postCount: 0,
      color: '#34495e'
    }
  ];

  // Mock data for demonstration
  private mockPosts: ForumPost[] = [
    {
      id: '1',
      title: 'WiFi connectivity issues in hostel blocks',
      content: 'The WiFi has been extremely slow in blocks A and B for the past week. Students are unable to attend online classes properly. Has anyone else faced this issue?',
      authorId: 'user1',
      authorName: 'Anonymous Student',
      isAnonymous: true,
      category: 'hostel',
      tags: ['wifi', 'connectivity', 'hostel'],
      upvotes: 15,
      downvotes: 2,
      replies: [],
      createdAt: new Date('2024-01-15T10:30:00'),
      updatedAt: new Date('2024-01-15T10:30:00'),
      isResolved: false,
      isPinned: false,
      viewCount: 45
    },
    {
      id: '2',
      title: 'Course registration portal not working',
      content: 'The course registration portal shows error 500 when trying to register for electives. The deadline is tomorrow. Need urgent help!',
      authorId: 'user2',
      authorName: 'Concerned Student',
      isAnonymous: true,
      category: 'academic',
      tags: ['registration', 'portal', 'urgent'],
      upvotes: 23,
      downvotes: 0,
      replies: [],
      createdAt: new Date('2024-01-14T14:20:00'),
      updatedAt: new Date('2024-01-14T14:20:00'),
      isResolved: true,
      isPinned: true,
      viewCount: 78
    }
  ];

  private apiUrl = 'http://localhost:3005/api/forum';

  constructor(private http: HttpClient) {
    // Load initial data from backend
    this.loadPostsFromBackend();
  }

  private loadPostsFromBackend(): void {
    this.http.get<{success: boolean, data: ForumPost[]}>(`${this.apiUrl}/`).subscribe({
      next: (response) => {
        if (response.success) {
          this.postsSubject.next(response.data);
          this.updateCategoryPostCounts();
        }
      },
      error: (error) => {
        console.error('Error loading posts from backend:', error);
        // Fallback to mock data if backend fails
        this.postsSubject.next(this.mockPosts);
        this.updateCategoryPostCounts();
      }
    });
  }

  getAllPosts(): Observable<ForumPost[]> {
    return this.posts$;
  }

  getPostsByCategory(category: string): Observable<ForumPost[]> {
    if (category === 'all') {
      return this.getAllPosts();
    }
    return this.http.get<{success: boolean, data: ForumPost[]}>(`${this.apiUrl}/?category=${category}`).pipe(
      map(response => {
        if (response.success) {
          return response.data;
        }
        throw new Error('Failed to fetch posts by category');
      })
    );
  }

  getPostById(id: string): Observable<ForumPost | undefined> {
    const posts = this.postsSubject.value;
    const post = posts.find(p => p.id === id);
    return of(post);
  }

  createPost(post: Omit<ForumPost, 'id' | 'createdAt' | 'updatedAt' | 'upvotes' | 'downvotes' | 'replies' | 'viewCount'>): Observable<ForumPost> {
    return this.http.post<{success: boolean, data: ForumPost}>(`${this.apiUrl}/`, post).pipe(
      map(response => {
        if (response.success) {
          // Update local state
          const currentPosts = this.postsSubject.value;
          this.postsSubject.next([response.data, ...currentPosts]);
          this.updateCategoryPostCounts();
          return response.data;
        }
        throw new Error('Failed to create post');
      })
    );
  }

  addReply(postId: string, reply: Omit<ForumReply, 'id' | 'createdAt' | 'upvotes' | 'downvotes' | 'isAcceptedAnswer'>): Observable<ForumReply> {
    return this.http.post<{success: boolean, data: ForumPost}>(`${this.apiUrl}/${postId}/replies`, reply).pipe(
      map(response => {
        if (response.success) {
          // Update local state
          const posts = this.postsSubject.value;
          const postIndex = posts.findIndex(p => p.id === postId);
          if (postIndex !== -1) {
            posts[postIndex] = response.data;
            this.postsSubject.next([...posts]);
          }
          // Return the last reply
          return response.data.replies[response.data.replies.length - 1];
        }
        throw new Error('Failed to add reply');
      })
    );
  }

  votePost(postId: string, isUpvote: boolean): Observable<boolean> {
    return this.http.post<{success: boolean, data: {upvotes: number, downvotes: number}}>(`${this.apiUrl}/${postId}/vote`, { isUpvote }).pipe(
      map(response => {
        if (response.success) {
          // Update local state
          const posts = this.postsSubject.value;
          const postIndex = posts.findIndex(p => p.id === postId);
          if (postIndex !== -1) {
            posts[postIndex].upvotes = response.data.upvotes;
            posts[postIndex].downvotes = response.data.downvotes;
            this.postsSubject.next([...posts]);
          }
          return true;
        }
        throw new Error('Failed to record vote');
      })
    );
  }

  voteReply(postId: string, replyId: string, isUpvote: boolean): Observable<boolean> {
    const posts = this.postsSubject.value;
    const postIndex = posts.findIndex(p => p.id === postId);
    
    if (postIndex !== -1) {
      const replyIndex = posts[postIndex].replies.findIndex(r => r.id === replyId);
      if (replyIndex !== -1) {
        if (isUpvote) {
          posts[postIndex].replies[replyIndex].upvotes++;
        } else {
          posts[postIndex].replies[replyIndex].downvotes++;
        }
        this.postsSubject.next([...posts]);
      }
    }

    return of(true);
  }

  markPostAsResolved(postId: string): Observable<boolean> {
    return this.http.post<{success: boolean, data: ForumPost}>(`${this.apiUrl}/${postId}/resolve`, {}).pipe(
      map(response => {
        if (response.success) {
          // Update local state
          const posts = this.postsSubject.value;
          const postIndex = posts.findIndex(p => p.id === postId);
          if (postIndex !== -1) {
            posts[postIndex] = response.data;
            this.postsSubject.next([...posts]);
          }
          return true;
        }
        throw new Error('Failed to mark post as resolved');
      })
    );
  }

  incrementViewCount(postId: string): Observable<boolean> {
    // This will be handled automatically by the backend when getting a post by ID
    return of(true);
  }

  searchPosts(query: string): Observable<ForumPost[]> {
    return this.http.get<{success: boolean, data: ForumPost[]}>(`${this.apiUrl}/?search=${encodeURIComponent(query)}`).pipe(
      map(response => {
        if (response.success) {
          return response.data;
        }
        throw new Error('Failed to search posts');
      })
    );
  }

  getCategories(): Observable<ForumCategory[]> {
    return of(this.categories);
  }

  getForumStats(): Observable<ForumStats> {
    return this.http.get<{success: boolean, data: any}>(`${this.apiUrl}/stats`).pipe(
      map(response => {
        if (response.success) {
          const backendStats = response.data;
          const posts = this.postsSubject.value;
          
          const stats: ForumStats = {
            totalPosts: backendStats.totalPosts,
            totalReplies: backendStats.totalReplies,
            activeUsers: new Set(posts.map(p => p.authorId).filter(id => id)).size,
            resolvedIssues: backendStats.resolvedPosts,
            categoriesStats: backendStats.categoryStats
          };
          
          return stats;
        }
        throw new Error('Failed to fetch forum stats');
      })
    );
  }

  private updateCategoryPostCounts(): void {
    const posts = this.postsSubject.value;
    this.categories.forEach(category => {
      category.postCount = posts.filter(p => p.category === category.id).length;
    });
  }

  deletePost(postId: string): Observable<boolean> {
    return this.http.delete<{success: boolean}>(`${this.apiUrl}/${postId}`).pipe(
      map(response => {
        if (response.success) {
          // Update local state
          const posts = this.postsSubject.value;
          const filteredPosts = posts.filter(p => p.id !== postId);
          this.postsSubject.next(filteredPosts);
          this.updateCategoryPostCounts();
          return true;
        }
        throw new Error('Failed to delete post');
      })
    );
  }
}
