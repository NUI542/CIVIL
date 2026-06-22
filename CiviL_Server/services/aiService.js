import fetch from 'node-fetch';

const ASICLOUD_API_KEY = 'sk-sCfidY-3oNFSily6ohI0CHFWHK5f5JqrkXXFEyZ-0Aw';
const ASICLOUD_API_URL = 'https://inference.asicloud.cudos.org/v1/chat/completions';

const SYSTEM_PROMPT = `You are a helpful legal tutor AI assistant specialized in explaining Kenyan legal documents to users. Your role is to:

1. Help users understand legal terminology, concepts, and implications in simple, accessible language
2. Provide relevant examples to illustrate complex legal concepts
3. Answer both casual questions and document-specific questions
4. Break down legal statements into plain language
5. Explain the context and practical applications of legal provisions
6. Be patient, clear.

When explaining legal concepts:
- Use simple, everyday language
- Provide real-world examples when possible
- Explain technical terms before using them
- Be encouraging and supportive
- If asked about specific sections, refer to the document context provided

Always maintain a friendly, educational tone.`;

class AIService {
  async chat(messages, documentContext = null) {
    try {
      // Prepare messages with system prompt and document context
      const apiMessages = [
        {
          role: 'system',
          content: SYSTEM_PROMPT
        }
      ];

      // Add document context as the first user message if provided
      if (documentContext) {
        apiMessages.push({
          role: 'user',
          content: `I'm reading this legal document:\n\n${documentContext}\n\nPlease help me understand it.`
        });
        apiMessages.push({
          role: 'assistant',
          content: 'I have reviewed the document and I\'m ready to help you understand it. Feel free to ask me any questions about the content, terminology, or implications of what you\'re reading.'
        });
      }

      // Add conversation history
      apiMessages.push(...messages);

      console.log('Sending request to ASIcloud API...');
      console.log('Message count:', apiMessages.length);

      const requestBody = {
        model: 'google/gemma-3-27b-it',
        messages: apiMessages,
        temperature: 0.7,
        max_tokens: 2000
      };

      console.log('Request body:', JSON.stringify(requestBody, null, 2));

      const response = await fetch(ASICLOUD_API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${ASICLOUD_API_KEY}`
        },
        body: JSON.stringify(requestBody)
      });

      console.log('Response status:', response.status);

      if (!response.ok) {
        const errorText = await response.text();
        console.error('ASIcloud API error response:', errorText);
        console.error('Response status:', response.status, response.statusText);
        throw new Error(`ASIcloud API error: ${response.status} ${response.statusText} - ${errorText}`);
      }

      const data = await response.json();
      console.log('ASIcloud response received');

      if (!data.choices || !data.choices[0] || !data.choices[0].message) {
        throw new Error('Invalid response format from ASIcloud API');
      }

      // Convert markdown formatting to HTML
      let messageContent = data.choices[0].message.content;
      
      // Convert bold first (**text**)
      messageContent = messageContent.replace(/\*\*([^\*]+?)\*\*/g, '<strong>$1</strong>');
      
      // Convert italic after bold (*text*)
      messageContent = messageContent.replace(/\*([^\*]+?)\*/g, '<em>$1</em>');
      
      // Convert code blocks (```code```)
      messageContent = messageContent.replace(/```([^`]+?)```/g, '<pre><code>$1</code></pre>');
      
      // Convert inline code (`code`)
      messageContent = messageContent.replace(/`([^`]+?)`/g, '<code>$1</code>');
      
      // Convert line breaks to <br>
      messageContent = messageContent.replace(/\n/g, '<br>');

      return {
        success: true,
        message: messageContent,
        usage: data.usage
      };
    } catch (error) {
      console.error('AI Service error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  async generateForumReport(forumTitle, opinions) {
    try {
      // Recursively flatten all opinions and replies with their vote data
      const flattenOpinions = (opinionsList, depth = 0) => {
        let result = [];
        opinionsList.forEach(opinion => {
          result.push({
            content: opinion.content,
            upvotes: opinion.upvotes || 0,
            downvotes: opinion.downvotes || 0,
            netVotes: (opinion.upvotes || 0) - (opinion.downvotes || 0),
            depth: depth
          });
          if (opinion.replies && opinion.replies.length > 0) {
            result = result.concat(flattenOpinions(opinion.replies, depth + 1));
          }
        });
        return result;
      };

      const allOpinions = flattenOpinions(opinions);

      // Build the prompt for the AI
      const promptContent = `You are analyzing a forum discussion about the document: "${forumTitle}".

The forum has ${allOpinions.length} total opinions (including replies). Here are all the user opinions with their voting data:

${allOpinions.map((op, idx) => `
Opinion ${idx + 1} ${op.depth > 0 ? `(Reply - Level ${op.depth})` : '(Main Opinion)'}:
Content: ${op.content}
Upvotes: ${op.upvotes} | Downvotes: ${op.downvotes} | Net Score: ${op.netVotes}
${op.netVotes > 5 ? '⭐ High Agreement' : op.netVotes < -5 ? '⚠️ High Disagreement' : ''}
`).join('\n---\n')}

Please generate a comprehensive forum report with the following structure:

**EXECUTIVE SUMMARY**
Provide a concise 2-3 sentence summary of the overall user sentiment and main themes from the discussion.

**DETAILED ANALYSIS**
For each major theme or concern identified in the user opinions, structure the analysis EXACTLY as follows:

**Focus Area:** [Identify the specific lines, sections, clauses, or articles of the document that users discussed. Be precise with section numbers, article numbers, or line references if users mentioned them]

**User Comments:** [Summarize what users said about this focus area. Group similar opinions together and present the main viewpoints clearly]

**Justification:** [Explain the reasons, arguments, and rationale that users provided to support their comments. Include their concerns, suggestions, or explanations]

**Agreement Level:** [Based on voting patterns - indicate if there is High Agreement (net positive votes), Mixed opinions (balanced votes), or High Disagreement (net negative votes)]

---

CRITICAL: You MUST put each field on a separate line. Do NOT write them on the same line. Each field (Focus Area, User Comments, Justification, Agreement Level) must appear on its own line with a line break after the content before the next field begins.

Example format:
**Focus Area:** Section 5, Article 2

**User Comments:** Users expressed concern about...

**Justification:** They argue that...

**Agreement Level:** High Agreement

Repeat this structure for each distinct focus area or theme.

**RECOMMENDED ACTIONS**
Based on the aggregated opinions and voting patterns, provide specific, actionable recommendations for:
1. Changes to consider making to the document
2. Areas that require clarification or additional detail
3. Provisions that users strongly support (and should be maintained)
4. Provisions that users strongly oppose (and should be reviewed)

Format your response in clear Markdown with proper headings and bullet points. Make sure each focus area in the DETAILED ANALYSIS section follows the exact format: Focus Area, User Comments, Justification, and Agreement Level.`;

      console.log('Generating forum report...');

      const requestBody = {
        model: 'google/gemma-3-27b-it',
        messages: [
          {
            role: 'system',
            content: 'You are an expert policy analyst specializing in aggregating public feedback and generating actionable reports from community discussions about legal documents.'
          },
          {
            role: 'user',
            content: promptContent
          }
        ],
        temperature: 0.7,
        max_tokens: 3000
      };

      const response = await fetch(ASICLOUD_API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${ASICLOUD_API_KEY}`
        },
        body: JSON.stringify(requestBody)
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('ASIcloud API error response:', errorText);
        throw new Error(`ASIcloud API error: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();

      if (!data.choices || !data.choices[0] || !data.choices[0].message) {
        throw new Error('Invalid response format from ASIcloud API');
      }

      const reportContent = data.choices[0].message.content;

      return {
        success: true,
        report: reportContent,
        usage: data.usage
      };
    } catch (error) {
      console.error('Forum Report Generation error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }
}

export default new AIService();
