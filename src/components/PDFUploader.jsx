import React, { useState, useRef } from 'react';
import { Upload, FileText, BookOpen, HelpCircle, Loader2, CheckCircle, AlertCircle } from 'lucide-react';
import { apiUrl } from '../lib/api';

const PDFUploader = ({ onPDFProcessed }) => {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState(null);
  const [uploadedPDFs, setUploadedPDFs] = useState([]);
  const [selectedPDF, setSelectedPDF] = useState(null);
  const fileInputRef = useRef(null);

  const handleFileSelect = async (event) => {
    const file = event.target.files[0];
    if (!file || !file.name.toLowerCase().endsWith('.pdf')) {
      setUploadStatus({ type: 'error', message: 'Please select a valid PDF file.' });
      return;
    }

    if (file.size > 16 * 1024 * 1024) { // 16MB limit
      setUploadStatus({ type: 'error', message: 'File size must be less than 16MB.' });
      return;
    }

    setIsUploading(true);
    setUploadStatus(null);

    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch(apiUrl('/api/upload-pdf'), {
        method: 'POST',
        body: formData
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Upload failed');
      }

      setUploadStatus({ type: 'success', message: 'PDF processed successfully!' });
      setUploadedPDFs(prev => [...prev, result]);
      setSelectedPDF(result);

      if (onPDFProcessed) {
        onPDFProcessed(result);
      }

    } catch (error) {
      console.error('PDF upload error:', error);
      setUploadStatus({ type: 'error', message: error.message || 'Failed to process PDF.' });
    } finally {
      setIsUploading(false);
    }
  };

  const loadPDFs = async () => {
    try {
      const response = await fetch(apiUrl('/api/get-pdfs'));
      const data = await response.json();
      setUploadedPDFs(data.pdfs || []);
    } catch (error) {
      console.error('Failed to load PDFs:', error);
    }
  };

  const selectPDF = async (pdfId) => {
    try {
      const response = await fetch(apiUrl(`/api/get-pdf/${pdfId}`));
      const pdf = await response.json();
      setSelectedPDF(pdf);
    } catch (error) {
      console.error('Failed to load PDF details:', error);
    }
  };

  React.useEffect(() => {
    loadPDFs();
  }, []);

  return (
    <div style={{ padding: '1.5rem', height: '100%', display: 'flex', flexDirection: 'column' }}>
      {/* Upload Section */}
      <div style={{
        marginBottom: '2rem',
        padding: '1.5rem',
        border: '2px dashed rgba(139, 92, 246, 0.3)',
        borderRadius: '12px',
        background: 'rgba(139, 92, 246, 0.05)',
        textAlign: 'center',
        transition: 'all 0.3s ease'
      }}>
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf"
          onChange={handleFileSelect}
          style={{ display: 'none' }}
        />

        <div style={{ marginBottom: '1rem' }}>
          {isUploading ? (
            <Loader2 className="animate-spin" size={48} color="#8b5cf6" />
          ) : (
            <Upload size={48} color="#8b5cf6" />
          )}
        </div>

        <h3 style={{ color: '#fff', fontSize: '1.2rem', fontWeight: 700, marginBottom: '0.5rem' }}>
          {isUploading ? 'Processing PDF...' : 'Upload Study Material'}
        </h3>

        <p style={{ color: '#ccc', fontSize: '0.9rem', marginBottom: '1rem' }}>
          Upload a PDF to get AI-generated summaries, key topics, and study questions
        </p>

        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={isUploading}
          style={{
            padding: '0.75rem 1.5rem',
            borderRadius: '8px',
            border: 'none',
            background: 'linear-gradient(135deg, #8b5cf6, #d946ef)',
            color: '#fff',
            fontWeight: 700,
            cursor: isUploading ? 'not-allowed' : 'pointer',
            opacity: isUploading ? 0.6 : 1,
            transition: 'all 0.3s ease'
          }}
        >
          {isUploading ? 'Processing...' : 'Choose PDF File'}
        </button>

        {/* Status Message */}
        {uploadStatus && (
          <div style={{
            marginTop: '1rem',
            padding: '0.75rem',
            borderRadius: '8px',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            background: uploadStatus.type === 'success' ? 'rgba(16, 185, 129, 0.2)' : 'rgba(239, 68, 68, 0.2)',
            border: `1px solid ${uploadStatus.type === 'success' ? '#10b981' : '#ef4444'}`
          }}>
            {uploadStatus.type === 'success' ? (
              <CheckCircle color="#10b981" size={20} />
            ) : (
              <AlertCircle color="#ef4444" size={20} />
            )}
            <span style={{
              color: uploadStatus.type === 'success' ? '#10b981' : '#ef4444',
              fontWeight: 600,
              fontSize: '0.9rem'
            }}>
              {uploadStatus.message}
            </span>
          </div>
        )}
      </div>

      {/* PDF List and Details */}
      <div style={{ flex: 1, display: 'flex', gap: '1rem' }}>
        {/* PDF List */}
        <div style={{
          flex: '0 0 300px',
          background: 'rgba(15, 23, 42, 0.6)',
          borderRadius: '12px',
          padding: '1rem',
          border: '1px solid rgba(139, 92, 246, 0.2)'
        }}>
          <h4 style={{ color: '#fff', fontSize: '1rem', fontWeight: 700, marginBottom: '1rem' }}>
            Your Study Materials
          </h4>

          {uploadedPDFs.length === 0 ? (
            <div style={{ textAlign: 'center', color: '#ccc', padding: '2rem' }}>
              <FileText size={32} color="#666" />
              <p style={{ marginTop: '1rem', fontSize: '0.9rem' }}>No PDFs uploaded yet</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {uploadedPDFs.map(pdf => (
                <div
                  key={pdf.id}
                  onClick={() => selectPDF(pdf.id)}
                  style={{
                    padding: '0.75rem',
                    borderRadius: '8px',
                    background: selectedPDF?.id === pdf.id ? 'rgba(139, 92, 246, 0.3)' : 'rgba(255, 255, 255, 0.05)',
                    border: selectedPDF?.id === pdf.id ? '1px solid #8b5cf6' : '1px solid transparent',
                    cursor: 'pointer',
                    transition: 'all 0.3s ease'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                    <FileText size={16} color="#8b5cf6" />
                    <span style={{ color: '#fff', fontWeight: 600, fontSize: '0.9rem' }}>
                      {pdf.filename}
                    </span>
                  </div>
                  <p style={{ color: '#ccc', fontSize: '0.8rem' }}>
                    {pdf.summary?.substring(0, 100)}...
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* PDF Details */}
        <div style={{
          flex: 1,
          background: 'rgba(15, 23, 42, 0.6)',
          borderRadius: '12px',
          padding: '1rem',
          border: '1px solid rgba(139, 92, 246, 0.2)',
          overflowY: 'auto'
        }}>
          {selectedPDF ? (
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
                <BookOpen size={20} color="#8b5cf6" />
                <h4 style={{ color: '#fff', fontSize: '1.1rem', fontWeight: 700 }}>
                  {selectedPDF.filename}
                </h4>
              </div>

              {/* Summary */}
              <div style={{ marginBottom: '1.5rem' }}>
                <h5 style={{ color: '#fff', fontSize: '1rem', fontWeight: 600, marginBottom: '0.5rem' }}>
                  📋 Summary
                </h5>
                <p style={{ color: '#ccc', lineHeight: 1.6, fontSize: '0.9rem' }}>
                  {selectedPDF.summary}
                </p>
              </div>

              {/* Key Topics */}
              <div style={{ marginBottom: '1.5rem' }}>
                <h5 style={{ color: '#fff', fontSize: '1rem', fontWeight: 600, marginBottom: '0.5rem' }}>
                  🎯 Key Topics
                </h5>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                  {selectedPDF.key_topics?.map((topic, index) => (
                    <span
                      key={index}
                      style={{
                        padding: '0.25rem 0.75rem',
                        background: 'rgba(139, 92, 246, 0.2)',
                        border: '1px solid rgba(139, 92, 246, 0.4)',
                        borderRadius: '20px',
                        color: '#fff',
                        fontSize: '0.8rem',
                        fontWeight: 500
                      }}
                    >
                      {topic}
                    </span>
                  ))}
                </div>
              </div>

              {/* Study Questions */}
              <div>
                <h5 style={{ color: '#fff', fontSize: '1rem', fontWeight: 600, marginBottom: '0.5rem' }}>
                  ❓ Study Questions
                </h5>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {selectedPDF.questions?.map((question, index) => (
                    <div
                      key={index}
                      style={{
                        padding: '0.75rem',
                        background: 'rgba(255, 255, 255, 0.05)',
                        borderRadius: '8px',
                        border: '1px solid rgba(255, 255, 255, 0.1)'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem' }}>
                        <HelpCircle size={16} color="#8b5cf6" style={{ marginTop: '0.1rem', flexShrink: 0 }} />
                        <span style={{ color: '#fff', fontSize: '0.9rem', lineHeight: 1.4 }}>
                          {question}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div style={{ textAlign: 'center', color: '#ccc', padding: '3rem' }}>
              <FileText size={48} color="#666" />
              <p style={{ marginTop: '1rem', fontSize: '1rem' }}>Select a PDF to view details</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default PDFUploader;
