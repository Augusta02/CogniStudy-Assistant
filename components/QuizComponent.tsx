import React, { useState } from 'react';
import { QuizQuestion, QuizResult } from '../types';
import { CheckCircle, XCircle } from './Icons';

interface QuizComponentProps {
  questions: QuizQuestion[];
  onExit: () => void;
}

export const QuizComponent: React.FC<QuizComponentProps> = ({ questions, onExit }) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [isAnswered, setIsAnswered] = useState(false);
  const [score, setScore] = useState(0);
  const [showResults, setShowResults] = useState(false);
  const [userAnswers, setUserAnswers] = useState<number[]>([]);

  const currentQuestion = questions[currentIndex];

  const handleOptionSelect = (index: number) => {
    if (isAnswered) return;
    setSelectedOption(index);
  };

  const checkAnswer = () => {
    if (selectedOption === null) return;
    
    const isCorrect = selectedOption === currentQuestion.correctAnswerIndex;
    if (isCorrect) setScore(s => s + 1);
    
    setIsAnswered(true);
    setUserAnswers([...userAnswers, selectedOption]);
  };

  const nextQuestion = () => {
    if (currentIndex < questions.length - 1) {
      setCurrentIndex(c => c + 1);
      setSelectedOption(null);
      setIsAnswered(false);
    } else {
      setShowResults(true);
    }
  };

  if (showResults) {
    const percentage = Math.round((score / questions.length) * 100);
    return (
      <div className="max-w-2xl mx-auto p-6 bg-white rounded-xl shadow-lg border border-gray-100 text-center">
        <div className="mb-6">
          <div className="inline-flex items-center justify-center w-24 h-24 rounded-full bg-blue-50 mb-4">
            <span className="text-3xl font-bold text-blue-600">{percentage}%</span>
          </div>
          <h2 className="text-2xl font-bold text-gray-800">Quiz Complete!</h2>
          <p className="text-gray-500">You scored {score} out of {questions.length}</p>
        </div>
        
        <div className="space-y-4 text-left mb-8 max-h-[400px] overflow-y-auto">
          {questions.map((q, idx) => (
            <div key={idx} className="p-4 rounded-lg bg-gray-50 text-sm">
              <p className="font-semibold text-gray-800 mb-2">{idx + 1}. {q.question}</p>
              <div className="flex items-center gap-2">
                 {userAnswers[idx] === q.correctAnswerIndex ? (
                    <span className="text-green-600 flex items-center gap-1 font-medium"><CheckCircle className="w-4 h-4"/> Correct</span>
                 ) : (
                    <span className="text-red-500 flex items-center gap-1 font-medium"><XCircle className="w-4 h-4"/> Your answer: {q.options[userAnswers[idx]]}</span>
                 )}
              </div>
              {userAnswers[idx] !== q.correctAnswerIndex && (
                 <p className="text-green-600 mt-1">Correct answer: {q.options[q.correctAnswerIndex]}</p>
              )}
            </div>
          ))}
        </div>

        <button 
          onClick={onExit}
          className="bg-gray-900 text-white px-8 py-3 rounded-lg font-medium hover:bg-gray-800 transition"
        >
          Return to Study Session
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto">
      <div className="mb-8 flex justify-between items-center text-sm font-medium text-gray-500">
        <span>Question {currentIndex + 1} of {questions.length}</span>
        <span>Score: {score}</span>
      </div>

      <div className="bg-white rounded-xl shadow-md border border-gray-100 overflow-hidden">
        {/* Progress Bar */}
        <div className="h-2 bg-gray-100 w-full">
          <div 
            className="h-full bg-blue-500 transition-all duration-300 ease-out"
            style={{ width: `${((currentIndex) / questions.length) * 100}%` }}
          />
        </div>

        <div className="p-8">
          <h3 className="text-xl font-bold text-gray-800 mb-6 leading-relaxed">
            {currentQuestion.question}
          </h3>

          <div className="space-y-3">
            {currentQuestion.options.map((option, idx) => {
              let optionClass = "w-full p-4 text-left rounded-lg border-2 transition-all duration-200 flex justify-between items-center ";
              
              if (isAnswered) {
                if (idx === currentQuestion.correctAnswerIndex) {
                  optionClass += "border-green-500 bg-green-50 text-green-700 font-medium";
                } else if (idx === selectedOption) {
                  optionClass += "border-red-500 bg-red-50 text-red-700";
                } else {
                  optionClass += "border-gray-100 text-gray-400 opacity-60";
                }
              } else {
                if (selectedOption === idx) {
                  optionClass += "border-blue-500 bg-blue-50 text-blue-700";
                } else {
                  optionClass += "border-gray-100 hover:border-blue-200 hover:bg-gray-50 text-gray-700";
                }
              }

              return (
                <button
                  key={idx}
                  onClick={() => handleOptionSelect(idx)}
                  disabled={isAnswered}
                  className={optionClass}
                >
                  <span>{option}</span>
                  {isAnswered && idx === currentQuestion.correctAnswerIndex && <CheckCircle className="w-5 h-5 text-green-600"/>}
                  {isAnswered && idx === selectedOption && idx !== currentQuestion.correctAnswerIndex && <XCircle className="w-5 h-5 text-red-500"/>}
                </button>
              );
            })}
          </div>

          {isAnswered && (
            <div className="mt-6 p-4 bg-blue-50 rounded-lg text-blue-800 text-sm">
              <span className="font-bold block mb-1">Explanation:</span>
              {currentQuestion.explanation}
            </div>
          )}

          <div className="mt-8 flex justify-end">
            {!isAnswered ? (
              <button
                onClick={checkAnswer}
                disabled={selectedOption === null}
                className={`px-6 py-2 rounded-lg font-medium transition ${
                  selectedOption !== null 
                    ? 'bg-blue-600 text-white hover:bg-blue-700' 
                    : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                }`}
              >
                Submit Answer
              </button>
            ) : (
              <button
                onClick={nextQuestion}
                className="bg-gray-900 text-white px-6 py-2 rounded-lg font-medium hover:bg-gray-800 transition"
              >
                {currentIndex < questions.length - 1 ? 'Next Question' : 'Finish Quiz'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
