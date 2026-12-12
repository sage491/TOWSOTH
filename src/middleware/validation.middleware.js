const { z } = require('zod');

// Middleware factory for validating request data with Zod schemas
exports.validate = (schema) => (req, res, next) => {
  try {
    // Validate request data against schema
    const validatedData = schema.parse(req.body);
    
    // Replace request body with validated data
    req.body = validatedData;
    
    next();
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        message: 'Validation error',
        errors: error.errors
      });
    }
    
    next(error);
  }
};

// Middleware to check if ID is valid UUID format
exports.validateId = (req, res, next) => {
  const idSchema = z.string().uuid('Invalid ID format');
  
  try {
    const { id } = req.params;
    idSchema.parse(id);
    next();
  } catch (error) {
    return res.status(400).json({
      message: 'Invalid ID format',
      error: error.errors
    });
  }
};