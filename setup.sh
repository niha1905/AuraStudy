#!/bin/bash

# Aura Study Setup Script
echo "🎯 Setting up Aura Study - AI-Powered Adaptive Learning Platform"
echo "================================================================="

# Check prerequisites
echo "📋 Checking prerequisites..."

if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js 18+ first."
    exit 1
fi

if ! command -v python &> /dev/null; then
    echo "❌ Python is not installed. Please install Python 3.8+ first."
    exit 1
fi

if ! command -v pip &> /dev/null; then
    echo "❌ pip is not installed. Please install pip first."
    exit 1
fi

echo "✅ Prerequisites check passed"

# Setup frontend
echo ""
echo "🎨 Setting up frontend..."
cd frontend
if [ ! -d "node_modules" ]; then
    npm install
    if [ $? -ne 0 ]; then
        echo "❌ Frontend dependencies installation failed"
        exit 1
    fi
else
    echo "📦 Frontend dependencies already installed"
fi

# Setup backend
echo ""
echo "🔧 Setting up backend..."
cd ../backend
if [ ! -d "venv" ]; then
    python -m venv venv
fi

# Activate virtual environment and install dependencies
source venv/bin/activate 2>/dev/null || source venv/Scripts/activate 2>/dev/null || echo "⚠️  Could not activate virtual environment automatically"

pip install -r requirements.txt
if [ $? -ne 0 ]; then
    echo "❌ Backend dependencies installation failed"
    exit 1
fi

# Check for model files
echo ""
echo "🤖 Checking for AI model files..."
if [ ! -f "model.h5" ]; then
    echo "⚠️  model.h5 not found in backend directory"
    echo "   Please download the emotion detection model and place it here"
fi

if [ ! -f "haarcascade_frontalface_default.xml" ]; then
    echo "⚠️  haarcascade_frontalface_default.xml not found in backend directory"
    echo "   Please download the OpenCV face cascade file and place it here"
fi

# Create environment files
echo ""
echo "🔐 Setting up environment files..."

if [ ! -f ".env" ]; then
    cat > .env << EOF
# Aura Study Backend Configuration
DEEPSEEK_API_KEY=your_deepseek_api_key_here
VITE_YOUTUBE_API_KEY=your_youtube_api_key_here
FLASK_ENV=development
EOF
    echo "📝 Created backend/.env - Please add your API keys"
else
    echo "📝 backend/.env already exists"
fi

cd ../frontend
if [ ! -f ".env" ]; then
    cat > .env << EOF
# Aura Study Frontend Configuration
VITE_YOUTUBE_API_KEY=your_youtube_api_key_here
EOF
    echo "📝 Created frontend/.env - Please add your API keys"
else
    echo "📝 frontend/.env already exists"
fi

echo ""
echo "🎉 Setup complete!"
echo ""
echo "📋 Next steps:"
echo "1. Add your API keys to the .env files"
echo "2. Download required model files if missing"
echo "3. Run the application:"
echo "   Backend: cd backend && python app.py"
echo "   Frontend: cd frontend && npm run dev"
echo ""
echo "📖 See README.md for detailed instructions"
echo ""
echo "🚀 Happy studying with Aura!"
