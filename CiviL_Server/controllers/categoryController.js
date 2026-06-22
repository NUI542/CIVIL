import Category from '../models/Category.js';

// Get all categories
export const getCategories = async (req, res) => {
  try {
    // Default categories
    const defaultCategories = [
      { id: 'acts', name: 'Acts in Force', icon: 'Scale', isCustom: false },
      { id: 'bills-tabled', name: 'Tabled Bills', icon: 'FileText', isCustom: false },
      { id: 'bills-drafted', name: 'Bills Drafted', icon: 'FileText', isCustom: false },
      { id: 'constitution', name: 'Constitution', icon: 'BookOpen', isCustom: false }
    ];

    // Get custom categories from database
    const customCategories = await Category.find().sort({ createdAt: 1 });

    // Combine default and custom categories
    const allCategories = [...defaultCategories, ...customCategories];

    res.json({
      success: true,
      data: allCategories
    });
  } catch (error) {
    console.error('Error fetching categories:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching categories',
      error: error.message
    });
  }
};

// Create new category
export const createCategory = async (req, res) => {
  try {
    const { name, icon } = req.body;

    if (!name) {
      return res.status(400).json({
        success: false,
        message: 'Category name is required'
      });
    }

    // Generate ID from name (lowercase, spaces to hyphens)
    const id = name.toLowerCase().replace(/\s+/g, '-');

    // Check if category already exists
    const existingCategory = await Category.findOne({ id });
    if (existingCategory) {
      return res.status(400).json({
        success: false,
        message: 'Category already exists'
      });
    }

    // Create new category
    const category = new Category({
      id,
      name,
      icon: icon || 'FileText',
      isCustom: true
    });

    await category.save();

    res.status(201).json({
      success: true,
      data: {
        id: category.id,
        name: category.name,
        icon: category.icon,
        isCustom: category.isCustom
      },
      message: 'Category created successfully'
    });
  } catch (error) {
    console.error('Error creating category:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating category',
      error: error.message
    });
  }
};

// Delete category (only custom categories can be deleted)
export const deleteCategory = async (req, res) => {
  try {
    const { categoryId } = req.params;

    const category = await Category.findOne({ id: categoryId });

    if (!category) {
      return res.status(404).json({
        success: false,
        message: 'Category not found'
      });
    }

    await Category.deleteOne({ id: categoryId });

    res.json({
      success: true,
      message: 'Category deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting category:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting category',
      error: error.message
    });
  }
};
