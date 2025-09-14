import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { saveAs } from 'file-saver';

export interface ExportableData {
  [key: string]: any;
}

/**
 * Export a chart element as PNG image
 */
export const exportChartAsPNG = async (
  elementId: string,
  filename: string = 'chart'
): Promise<void> => {
  try {
    const element = document.getElementById(elementId);
    if (!element) {
      throw new Error(`Element with id "${elementId}" not found`);
    }

    const canvas = await html2canvas(element, {
      backgroundColor: '#ffffff',
      scale: 2,
      logging: false,
      useCORS: true,
      allowTaint: true,
    });

    canvas.toBlob((blob) => {
      if (blob) {
        saveAs(blob, `${filename}.png`);
      }
    });
  } catch (error) {
    console.error('Error exporting chart as PNG:', error);
    throw error;
  }
};

/**
 * Export a chart element as PDF
 */
export const exportChartAsPDF = async (
  elementId: string,
  filename: string = 'chart'
): Promise<void> => {
  try {
    const element = document.getElementById(elementId);
    if (!element) {
      throw new Error(`Element with id "${elementId}" not found`);
    }

    const canvas = await html2canvas(element, {
      backgroundColor: '#ffffff',
      scale: 2,
      logging: false,
      useCORS: true,
      allowTaint: true,
    });

    const imgData = canvas.toDataURL('image/png');
    const pdf = new jsPDF({
      orientation: canvas.width > canvas.height ? 'landscape' : 'portrait',
      unit: 'px',
      format: [canvas.width, canvas.height],
    });

    pdf.addImage(imgData, 'PNG', 0, 0, canvas.width, canvas.height);
    pdf.save(`${filename}.pdf`);
  } catch (error) {
    console.error('Error exporting chart as PDF:', error);
    throw error;
  }
};

/**
 * Export data as CSV
 */
export const exportDataAsCSV = (
  data: ExportableData[],
  filename: string = 'data'
): void => {
  try {
    if (!data || data.length === 0) {
      throw new Error('No data to export');
    }

    // Get headers from the first object
    const headers = Object.keys(data[0]);
    
    // Create CSV content
    const csvContent = [
      headers.join(','), // Header row
      ...data.map(row => 
        headers.map(header => {
          const value = row[header];
          // Handle values that contain commas or quotes
          if (typeof value === 'string' && (value.includes(',') || value.includes('"'))) {
            return `"${value.replace(/"/g, '""')}"`;
          }
          return value?.toString() || '';
        }).join(',')
      )
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    saveAs(blob, `${filename}.csv`);
  } catch (error) {
    console.error('Error exporting data as CSV:', error);
    throw error;
  }
};

/**
 * Generate a comprehensive PDF report with multiple charts and data
 */
export const exportComprehensiveReport = async (
  chartElementIds: string[],
  reportTitle: string = 'Analytics Report',
  reportData?: {
    summary: string;
    insights: string[];
    metadata: {
      generatedAt: string;
      dateRange: string;
    };
  }
): Promise<void> => {
  try {
    const pdf = new jsPDF('portrait', 'mm', 'a4');
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const margin = 20;
    let currentY = margin;

    // Add title
    pdf.setFontSize(20);
    pdf.setFont('helvetica', 'bold');
    pdf.text(reportTitle, margin, currentY);
    currentY += 15;

    // Add metadata if provided
    if (reportData?.metadata) {
      pdf.setFontSize(10);
      pdf.setFont('helvetica', 'normal');
      pdf.text(`Generated: ${reportData.metadata.generatedAt}`, margin, currentY);
      currentY += 5;
      pdf.text(`Date Range: ${reportData.metadata.dateRange}`, margin, currentY);
      currentY += 15;
    }

    // Add summary if provided
    if (reportData?.summary) {
      pdf.setFontSize(14);
      pdf.setFont('helvetica', 'bold');
      pdf.text('Executive Summary', margin, currentY);
      currentY += 10;
      
      pdf.setFontSize(10);
      pdf.setFont('helvetica', 'normal');
      const splitSummary = pdf.splitTextToSize(reportData.summary, pageWidth - 2 * margin);
      pdf.text(splitSummary, margin, currentY);
      currentY += splitSummary.length * 5 + 10;
    }

    // Add charts
    for (const elementId of chartElementIds) {
      const element = document.getElementById(elementId);
      if (!element) continue;

      // Check if we need a new page
      if (currentY > pageHeight - 100) {
        pdf.addPage();
        currentY = margin;
      }

      try {
        const canvas = await html2canvas(element, {
          backgroundColor: '#ffffff',
          scale: 1,
          logging: false,
          useCORS: true,
          allowTaint: true,
        });

        const imgData = canvas.toDataURL('image/png');
        const aspectRatio = canvas.height / canvas.width;
        const chartWidth = pageWidth - 2 * margin;
        const chartHeight = chartWidth * aspectRatio;

        // Check if chart fits on current page
        if (currentY + chartHeight > pageHeight - margin) {
          pdf.addPage();
          currentY = margin;
        }

        pdf.addImage(imgData, 'PNG', margin, currentY, chartWidth, chartHeight);
        currentY += chartHeight + 15;
      } catch (error) {
        console.error(`Error capturing chart ${elementId}:`, error);
      }
    }

    // Add insights if provided
    if (reportData?.insights && reportData.insights.length > 0) {
      if (currentY > pageHeight - 60) {
        pdf.addPage();
        currentY = margin;
      }

      pdf.setFontSize(14);
      pdf.setFont('helvetica', 'bold');
      pdf.text('Key Insights', margin, currentY);
      currentY += 10;

      pdf.setFontSize(10);
      pdf.setFont('helvetica', 'normal');
      
      reportData.insights.forEach((insight, index) => {
        if (currentY > pageHeight - 20) {
          pdf.addPage();
          currentY = margin;
        }
        
        const splitInsight = pdf.splitTextToSize(`${index + 1}. ${insight}`, pageWidth - 2 * margin);
        pdf.text(splitInsight, margin, currentY);
        currentY += splitInsight.length * 5 + 5;
      });
    }

    // Save the PDF
    pdf.save(`${reportTitle.toLowerCase().replace(/\s+/g, '-')}.pdf`);
  } catch (error) {
    console.error('Error generating comprehensive report:', error);
    throw error;
  }
};

/**
 * Helper function to format data for CSV export
 */
export const formatDataForCSV = (data: any[], type: 'task-completion' | 'team-performance' | 'project-progress' | 'workload-distribution'): ExportableData[] => {
  switch (type) {
    case 'task-completion':
      return data.map(item => ({
        Date: item.date,
        'Tasks Completed': item.completed,
        'Tasks Created': item.created,
        'Completion Rate': `${((item.completed / (item.created || 1)) * 100).toFixed(1)}%`
      }));
    
    case 'team-performance':
      return data.map(item => ({
        'Team Member': item.name,
        'Tasks Completed': item.completed,
        'Tasks In Progress': item.inProgress,
        'Completion Rate': `${item.completionRate}%`,
        'Average Days per Task': item.averageDays
      }));
    
    case 'project-progress':
      return data.map(item => ({
        Project: item.name,
        'Total Tasks': item.total,
        'Completed Tasks': item.completed,
        'In Progress': item.inProgress,
        'Not Started': item.notStarted,
        'Completion Percentage': `${item.percentage}%`
      }));
    
    case 'workload-distribution':
      return data.map(item => ({
        Date: item.date,
        'High Priority': item.high,
        'Medium Priority': item.medium,
        'Low Priority': item.low,
        'Total Tasks': item.high + item.medium + item.low
      }));
    
    default:
      return data;
  }
};