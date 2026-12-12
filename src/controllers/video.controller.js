const { z } = require('zod');
const prisma = require('../prisma/client');

// Validation schema
const videoSchema = z.object({
  title: z.string().min(2, 'Title must be at least 2 characters'),
  embedUrl: z.string().url('Invalid video URL'),
  description: z.string().optional(),
  subjectId: z.string().uuid('Invalid subject ID')
});

// Get all videos
exports.getAllVideos = async (req, res) => {
  try {
    const videos = await prisma.video.findMany({
      include: {
        subject: {
          select: {
            id: true,
            name: true
          }
        }
      }
    });
    
    res.status(200).json({ videos });
  } catch (error) {
    console.error('Get all videos error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Get video by ID
exports.getVideoById = async (req, res) => {
  try {
    const { id } = req.params;
    
    const video = await prisma.video.findUnique({
      where: { id },
      include: {
        subject: {
          select: {
            id: true,
            name: true
          }
        }
      }
    });
    
    if (!video) {
      return res.status(404).json({ message: 'Video not found' });
    }
    
    res.status(200).json({ video });
  } catch (error) {
    console.error('Get video by ID error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Create new video (Admin only)
exports.createVideo = async (req, res) => {
  try {
    // Validate request body
    const validatedData = videoSchema.parse(req.body);
    
    // Check if subject exists
    const subjectExists = await prisma.subject.findUnique({
      where: { id: validatedData.subjectId }
    });
    
    if (!subjectExists) {
      return res.status(404).json({ message: 'Subject not found' });
    }
    
    // Create video
    const video = await prisma.video.create({
      data: {
        title: validatedData.title,
        embedUrl: validatedData.embedUrl,
        description: validatedData.description,
        subjectId: validatedData.subjectId
      }
    });
    
    res.status(201).json({
      message: 'Video created successfully',
      video
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ 
        message: 'Validation error', 
        errors: error.errors 
      });
    }
    console.error('Create video error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Update video (Admin only)
exports.updateVideo = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Validate request body
    const validatedData = videoSchema.parse(req.body);
    
    // Check if video exists
    const videoExists = await prisma.video.findUnique({
      where: { id }
    });
    
    if (!videoExists) {
      return res.status(404).json({ message: 'Video not found' });
    }
    
    // Check if subject exists
    const subjectExists = await prisma.subject.findUnique({
      where: { id: validatedData.subjectId }
    });
    
    if (!subjectExists) {
      return res.status(404).json({ message: 'Subject not found' });
    }
    
    // Update video
    const video = await prisma.video.update({
      where: { id },
      data: {
        title: validatedData.title,
        embedUrl: validatedData.embedUrl,
        description: validatedData.description,
        subjectId: validatedData.subjectId
      }
    });
    
    res.status(200).json({
      message: 'Video updated successfully',
      video
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ 
        message: 'Validation error', 
        errors: error.errors 
      });
    }
    console.error('Update video error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Delete video (Admin only)
exports.deleteVideo = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Check if video exists
    const videoExists = await prisma.video.findUnique({
      where: { id }
    });
    
    if (!videoExists) {
      return res.status(404).json({ message: 'Video not found' });
    }
    
    // Delete video
    await prisma.video.delete({
      where: { id }
    });
    
    res.status(200).json({
      message: 'Video deleted successfully'
    });
  } catch (error) {
    console.error('Delete video error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Get videos by subject ID
exports.getVideosBySubject = async (req, res) => {
  try {
    const { subjectId } = req.params;
    
    // Check if subject exists
    const subjectExists = await prisma.subject.findUnique({
      where: { id: subjectId }
    });
    
    if (!subjectExists) {
      return res.status(404).json({ message: 'Subject not found' });
    }
    
    const videos = await prisma.video.findMany({
      where: { subjectId },
      orderBy: { createdAt: 'desc' }
    });
    
    res.status(200).json({ videos });
  } catch (error) {
    console.error('Get videos by subject error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Mark video as watched
exports.markVideoAsWatched = async (req, res) => {
  try {
    const { videoId } = req.params;
    const userId = req.user.id;
    
    // Check if video exists
    const videoExists = await prisma.video.findUnique({
      where: { id: videoId }
    });
    
    if (!videoExists) {
      return res.status(404).json({ message: 'Video not found' });
    }
    
    // Check if progress already exists
    const progressExists = await prisma.progress.findFirst({
      where: {
        userId,
        videoId
      }
    });
    
    if (progressExists) {
      // Update existing progress
      const progress = await prisma.progress.update({
        where: { id: progressExists.id },
        data: { completed: true }
      });
      
      return res.status(200).json({
        message: 'Video marked as watched',
        progress
      });
    }
    
    // Create new progress
    const progress = await prisma.progress.create({
      data: {
        userId,
        videoId,
        completed: true
      }
    });
    
    res.status(201).json({
      message: 'Video marked as watched',
      progress
    });
  } catch (error) {
    console.error('Mark video as watched error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};