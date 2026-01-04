import React, { useState, useEffect } from 'react';
import { Flashcard } from '../types';
import { ChevronLeft, Layers } from './Icons';

interface FlashcardComponentProps {
  cards: Flashcard[];
  onExit: () => void;
}

export const FlashcardComponent: React.FC<FlashcardComponentProps> = ({ cards, onExit }) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [direction, setDirection] = useState<'left' | 'right'>('right');

  // Reset flip state when card changes
  useEffect(() => {
    setIsFlipped(false);
  }, [currentIndex]);

  const handleNext = () => {
    if (currentIndex < cards.length - 1) {
      setDirection('right');
      setCurrentIndex(c => c + 1);
    }
  };

  const handlePrev = () => {
    if (currentIndex > 0) {
      setDirection('left');
      setCurrentIndex(c => c - 1);
    }
  };

  const handleFlip = () => {
    setIsFlipped(!isFlipped);
  };

  const progress = ((currentIndex + 1) / cards.length) * 100;

  return (
    <div className="max-w-4xl mx-auto h-full flex flex-col items-center justify-center min-h-[500px]">
      <style>
        {`
          .perspective-1000 {
            perspective: 1000px;
          }
          .transform-style-3d {
            transform-style: preserve-3d;
          }
          .backface-hidden {
            backface-visibility: hidden;
            -webkit-backface-visibility: hidden;
          }
          .rotate-y-180 {
            transform: rotateY(180deg);
          }
        `}
      </style>

      {/* Header Info */}
      <div className="w-full mb-8 flex justify-between items-end">
        <div>
          <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
            <Layers className="w-6 h-6 text-blue-500" />
            Flashcards
          </h2>
          <p className="text-gray-500 text-sm mt-1">Click the card to flip</p>
        </div>
        <div className="text-right">
          <div className="text-2xl font-bold text-blue-600">
            {currentIndex + 1} <span className="text-gray-300 text-lg">/ {cards.length}</span>
          </div>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="w-full h-1.5 bg-gray-100 rounded-full mb-10 overflow-hidden">
        <div 
          className="h-full bg-blue-500 transition-all duration-300 ease-out"
          style={{ width: `${progress}%` }}
        />
      </div>

      {/* Card Container */}
      <div 
        className="relative w-full max-w-2xl aspect-[1.6] perspective-1000 cursor-pointer group"
        onClick={handleFlip}
      >
        <div className={`relative w-full h-full transition-transform duration-500 transform-style-3d shadow-xl rounded-2xl ${isFlipped ? 'rotate-y-180' : ''}`}>
          
          {/* Front of Card */}
          <div className="absolute inset-0 w-full h-full bg-white rounded-2xl p-10 flex flex-col items-center justify-center text-center backface-hidden border border-gray-100">
            <span className="absolute top-6 left-6 text-xs font-bold text-blue-500 uppercase tracking-widest bg-blue-50 px-3 py-1 rounded-full">
              Term
            </span>
            <div className="prose prose-lg max-w-none">
              <h3 className="text-3xl font-bold text-gray-800 leading-tight">
                {cards[currentIndex].front}
              </h3>
            </div>
            <p className="absolute bottom-6 text-gray-400 text-xs flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
              Tap to see definition
            </p>
          </div>

          {/* Back of Card */}
          <div className="absolute inset-0 w-full h-full bg-blue-600 rounded-2xl p-10 flex flex-col items-center justify-center text-center backface-hidden rotate-y-180 border border-blue-500">
             <span className="absolute top-6 left-6 text-xs font-bold text-blue-100 uppercase tracking-widest bg-white/20 px-3 py-1 rounded-full">
              Definition
            </span>
            <div className="prose prose-lg prose-invert max-w-none">
              <p className="text-xl font-medium text-white leading-relaxed">
                {cards[currentIndex].back}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="flex items-center gap-6 mt-12">
        <button
          onClick={(e) => { e.stopPropagation(); handlePrev(); }}
          disabled={currentIndex === 0}
          className="p-4 rounded-full bg-white border border-gray-200 text-gray-600 hover:bg-gray-50 hover:border-blue-300 hover:text-blue-600 disabled:opacity-30 disabled:cursor-not-allowed transition-all shadow-sm"
        >
          <ChevronLeft className="w-6 h-6" />
        </button>

        <button
          onClick={(e) => { e.stopPropagation(); setIsFlipped(!isFlipped); }}
          className="px-8 py-3 rounded-full font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 transition-colors"
        >
          {isFlipped ? 'Show Term' : 'Show Definition'}
        </button>

        <button
          onClick={(e) => { e.stopPropagation(); handleNext(); }}
          disabled={currentIndex === cards.length - 1}
          className="p-4 rounded-full bg-white border border-gray-200 text-gray-600 hover:bg-gray-50 hover:border-blue-300 hover:text-blue-600 disabled:opacity-30 disabled:cursor-not-allowed transition-all shadow-sm"
        >
          <ChevronLeft className="w-6 h-6 rotate-180" />
        </button>
      </div>

      <button 
        onClick={onExit}
        className="mt-8 text-gray-400 hover:text-gray-600 text-sm font-medium transition-colors"
      >
        Exit Flashcard Mode
      </button>
    </div>
  );
};