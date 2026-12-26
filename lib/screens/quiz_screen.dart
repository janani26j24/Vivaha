import 'dart:math';

import 'package:flutter/material.dart';

import '../app.dart';
import '../data/customs_data.dart';
import '../models/custom.dart';
import '../models/quiz_question.dart';
import '../models/quiz_result.dart';
import '../services/app_state.dart';
import '../utils/quiz_builder.dart';
import '../widgets/attempt_tile.dart';

enum _QuizPhase { setup, playing, results }

/// Quiz tab: choose a region, answer up to five questions and review mistakes.
class QuizScreen extends StatefulWidget {
  const QuizScreen({super.key});

  @override
  State<QuizScreen> createState() => _QuizScreenState();
}

class _QuizScreenState extends State<QuizScreen> {
  final Random _random = Random();

  _QuizPhase _phase = _QuizPhase.setup;
  String _region = kAllRegions;
  List<QuizQuestion> _questions = <QuizQuestion>[];
  final Map<int, int> _answers = <int, int>{};
  int _current = 0;
  int _score = 0;

  int get _availableCount => questionsForRegion(_region).length;

  void _startQuiz() {
    final List<QuizQuestion> questions = pickQuizQuestions(
      region: _region,
      count: kQuizQuestionCount,
      random: _random,
    );
    if (questions.isEmpty) return;
    setState(() {
      _questions = questions;
      _answers.clear();
      _current = 0;
      _score = 0;
      _phase = _QuizPhase.playing;
    });
  }

  void _selectOption(int index) {
    if (_answers.containsKey(_current)) return;
    setState(() {
      _answers[_current] = index;
      if (_questions[_current].isCorrect(index)) {
        _score += 1;
      }
    });
  }

  Future<void> _nextOrFinish() async {
    if (!_answers.containsKey(_current)) return;
    if (_current + 1 < _questions.length) {
      setState(() => _current += 1);
      return;
    }
    final AppState state = AppScope.of(context);
    setState(() => _phase = _QuizPhase.results);
    await state.recordQuiz(
      score: _score,
      total: _questions.length,
      region: _region,
    );
  }

  void _backToSetup() {
    setState(() {
      _phase = _QuizPhase.setup;
      _answers.clear();
      _current = 0;
      _score = 0;
    });
  }

  @override
  Widget build(BuildContext context) {
    return switch (_phase) {
      _QuizPhase.setup => _buildSetup(context),
      _QuizPhase.playing => _buildQuestion(context),
      _QuizPhase.results => _buildResults(context),
    };
  }

  Widget _buildSetup(BuildContext context) {
    final ThemeData theme = Theme.of(context);
    final AppState state = AppScope.of(context);
    final int available = _availableCount;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 28),
      children: <Widget>[
        Container(
          padding: const EdgeInsets.all(18),
          decoration: BoxDecoration(
            color: theme.colorScheme.secondaryContainer,
            borderRadius: BorderRadius.circular(22),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: <Widget>[
              Row(
                children: <Widget>[
                  Icon(
                    Icons.quiz,
                    color: theme.colorScheme.onSecondaryContainer,
                    size: 24,
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Text(
                      'How well do you know wedding traditions?',
                      style: theme.textTheme.titleMedium?.copyWith(
                        color: theme.colorScheme.onSecondaryContainer,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              Text(
                'Each quiz has up to $kQuizQuestionCount questions. You get an explanation after every answer, and your best score is saved to your progress.',
                style: theme.textTheme.bodyMedium?.copyWith(
                  color: theme.colorScheme.onSecondaryContainer,
                  height: 1.45,
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 20),
        Text(
          'Choose a region',
          style: theme.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w800),
        ),
        const SizedBox(height: 10),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: <Widget>[
            for (final String region in <String>[kAllRegions, ...kRegions])
              ChoiceChip(
                label: Text(region),
                selected: _region == region,
                onSelected: (bool selected) {
                  if (selected) setState(() => _region = region);
                },
              ),
          ],
        ),
        const SizedBox(height: 18),
        Text(
          '$available question${available == 1 ? '' : 's'} available for ${_region == kAllRegions ? 'all regions' : _region}.',
          style: theme.textTheme.bodyMedium?.copyWith(
            color: theme.colorScheme.onSurfaceVariant,
          ),
        ),
        const SizedBox(height: 16),
        FilledButton.icon(
          onPressed: available == 0 ? null : _startQuiz,
          style: FilledButton.styleFrom(
            minimumSize: const Size.fromHeight(52),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(16),
            ),
          ),
          icon: const Icon(Icons.play_arrow),
          label: const Text('Start quiz'),
        ),
        if (state.quizResults.isNotEmpty) ...<Widget>[
          const SizedBox(height: 24),
          Text(
            'Recent attempts',
            style: theme.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w800),
          ),
          const SizedBox(height: 8),
          ...state.quizResults
              .take(3)
              .map((QuizResult result) => AttemptTile(result: result)),
        ],
      ],
    );
  }

  Widget _buildQuestion(BuildContext context) {
    final ThemeData theme = Theme.of(context);
    final QuizQuestion question = _questions[_current];
    final WeddingCustom? source = customById(question.customId);
    final int? selected = _answers[_current];
    final bool answered = selected != null;
    final bool correct = selected != null && question.isCorrect(selected);

    return ListView(
      key: ValueKey<int>(_current),
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 28),
      children: <Widget>[
        Row(
          children: <Widget>[
            Expanded(
              child: Text(
                'Question ${_current + 1} of ${_questions.length}',
                style: theme.textTheme.labelLarge?.copyWith(
                  color: theme.colorScheme.onSurfaceVariant,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
            Text(
              'Score: $_score',
              style: theme.textTheme.labelLarge?.copyWith(fontWeight: FontWeight.w800),
            ),
          ],
        ),
        const SizedBox(height: 8),
        ClipRRect(
          borderRadius: BorderRadius.circular(999),
          child: LinearProgressIndicator(
            value: (_current + (answered ? 1 : 0)) / _questions.length,
            minHeight: 8,
            backgroundColor: theme.colorScheme.surfaceContainerHighest,
          ),
        ),
        const SizedBox(height: 20),
        Text(
          question.prompt,
          style: theme.textTheme.titleLarge?.copyWith(
            fontWeight: FontWeight.w800,
            height: 1.3,
          ),
        ),
        const SizedBox(height: 16),
        for (int i = 0; i < question.options.length; i++)
          _OptionTile(
            key: ValueKey<String>('quiz-option-$i'),
            label: question.options[i],
            state: _optionState(question, i, selected),
            onTap: answered ? null : () => _selectOption(i),
          ),
        if (answered) ...<Widget>[
          const SizedBox(height: 6),
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: correct
                  ? theme.colorScheme.primaryContainer
                  : theme.colorScheme.errorContainer,
              borderRadius: BorderRadius.circular(16),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: <Widget>[
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: <Widget>[
                    Icon(
                      correct ? Icons.check_circle : Icons.cancel,
                      size: 20,
                      color: correct
                          ? theme.colorScheme.onPrimaryContainer
                          : theme.colorScheme.onErrorContainer,
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        correct
                            ? 'Correct!'
                            : 'Not quite — the answer is: ${question.correctAnswer}',
                        style: theme.textTheme.titleSmall?.copyWith(
                          fontWeight: FontWeight.w800,
                          color: correct
                              ? theme.colorScheme.onPrimaryContainer
                              : theme.colorScheme.onErrorContainer,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                Text(
                  question.explanation,
                  style: theme.textTheme.bodyMedium?.copyWith(
                    color: correct
                        ? theme.colorScheme.onPrimaryContainer
                        : theme.colorScheme.onErrorContainer,
                    height: 1.4,
                  ),
                ),
                if (source != null) ...<Widget>[
                  const SizedBox(height: 6),
                  Text(
                    'From: ${source.title} · ${source.region}',
                    style: theme.textTheme.bodySmall?.copyWith(
                      color: correct
                          ? theme.colorScheme.onPrimaryContainer
                          : theme.colorScheme.onErrorContainer,
                    ),
                  ),
                ],
              ],
            ),
          ),
          const SizedBox(height: 16),
          FilledButton.icon(
            onPressed: _nextOrFinish,
            style: FilledButton.styleFrom(
              minimumSize: const Size.fromHeight(52),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(16),
              ),
            ),
            icon: Icon(
              _current + 1 < _questions.length
                  ? Icons.arrow_forward
                  : Icons.emoji_events,
            ),
            label: Text(
              _current + 1 < _questions.length
                  ? 'Next question'
                  : 'See my results',
            ),
          ),
        ],
      ],
    );
  }

  Widget _buildResults(BuildContext context) {
    final ThemeData theme = Theme.of(context);
    final int total = _questions.length;
    final double ratio = total == 0 ? 0 : _score / total;
    final int percent = (ratio * 100).round();
    final String headline;
    final String message;
    if (percent == 100) {
      headline = 'Tradition expert!';
      message = 'A perfect score. You know these traditions inside out.';
    } else if (percent >= 60) {
      headline = 'Well done!';
      message =
          'You have a strong grasp of these customs. Review the ones you missed below.';
    } else {
      headline = 'Good start — keep exploring';
      message =
          'Every tradition you learn makes the next one easier. Read the explanations below and try again.';
    }
    final ButtonStyle fullWidth = OutlinedButton.styleFrom(
      minimumSize: const Size.fromHeight(52),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
    );

    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 28),
      children: <Widget>[
        Container(
          padding: const EdgeInsets.all(20),
          decoration: BoxDecoration(
            color: theme.colorScheme.primary,
            borderRadius: BorderRadius.circular(24),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: <Widget>[
              Text(
                headline,
                style: theme.textTheme.headlineSmall?.copyWith(
                  color: theme.colorScheme.onPrimary,
                  fontWeight: FontWeight.w800,
                ),
              ),
              const SizedBox(height: 8),
              Text(
                '$_score of $total correct ($percent%) · ${_region == kAllRegions ? 'All regions' : _region}',
                style: theme.textTheme.bodyMedium?.copyWith(
                  color: theme.colorScheme.onPrimary,
                  height: 1.4,
                  fontWeight: FontWeight.w700,
                ),
              ),
              const SizedBox(height: 8),
              Text(
                message,
                style: theme.textTheme.bodyMedium?.copyWith(
                  color: theme.colorScheme.onPrimary,
                  height: 1.4,
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        FilledButton.icon(
          onPressed: _startQuiz,
          style: FilledButton.styleFrom(
            minimumSize: const Size.fromHeight(52),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(16),
            ),
          ),
          icon: const Icon(Icons.refresh),
          label: const Text('Try again with new questions'),
        ),
        const SizedBox(height: 10),
        OutlinedButton.icon(
          onPressed: _backToSetup,
          style: fullWidth,
          icon: const Icon(Icons.tune),
          label: const Text('Choose another region'),
        ),
        const SizedBox(height: 24),
        Text(
          'Review your answers',
          style: theme.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w800),
        ),
        const SizedBox(height: 8),
        for (int i = 0; i < _questions.length; i++)
          _ReviewTile(
            question: _questions[i],
            chosenIndex: _answers[i],
            index: i,
          ),
      ],
    );
  }

  _OptionState _optionState(
    QuizQuestion question,
    int index,
    int? selected,
  ) {
    if (selected == null) return _OptionState.idle;
    if (index == question.correctIndex) return _OptionState.correct;
    if (index == selected) return _OptionState.wrong;
    return _OptionState.dimmed;
  }
}

enum _OptionState { idle, correct, wrong, dimmed }

class _OptionTile extends StatelessWidget {
  const _OptionTile({
    super.key,
    required this.label,
    required this.state,
    required this.onTap,
  });

  final String label;
  final _OptionState state;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final ThemeData theme = Theme.of(context);
    Color background = theme.colorScheme.surfaceContainerLow;
    Color foreground = theme.colorScheme.onSurface;
    Color border = theme.colorScheme.outlineVariant;
    IconData? trailingIcon;

    if (state == _OptionState.correct) {
      background = theme.colorScheme.primaryContainer;
      foreground = theme.colorScheme.onPrimaryContainer;
      border = theme.colorScheme.primary;
      trailingIcon = Icons.check_circle;
    } else if (state == _OptionState.wrong) {
      background = theme.colorScheme.errorContainer;
      foreground = theme.colorScheme.onErrorContainer;
      border = theme.colorScheme.error;
      trailingIcon = Icons.cancel;
    } else if (state == _OptionState.dimmed) {
      foreground = theme.colorScheme.onSurfaceVariant;
    }

    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Material(
        color: background,
        clipBehavior: Clip.antiAlias,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
          side: BorderSide(color: border),
        ),
        child: InkWell(
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
            child: Row(
              children: <Widget>[
                Expanded(
                  child: Text(
                    label,
                    style: theme.textTheme.bodyLarge?.copyWith(
                      color: foreground,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
                if (trailingIcon != null) ...<Widget>[
                  const SizedBox(width: 8),
                  Icon(trailingIcon, color: foreground, size: 20),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _ReviewTile extends StatelessWidget {
  const _ReviewTile({
    required this.question,
    required this.chosenIndex,
    required this.index,
  });

  final QuizQuestion question;
  final int? chosenIndex;
  final int index;

  @override
  Widget build(BuildContext context) {
    final ThemeData theme = Theme.of(context);
    final int? chosen = chosenIndex;
    final bool correct = chosen != null && question.isCorrect(chosen);
    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(
        color: theme.colorScheme.surfaceContainerLow,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: theme.colorScheme.outlineVariant),
      ),
      child: ExpansionTile(
        shape: const Border(),
        collapsedShape: const Border(),
        leading: Icon(
          correct ? Icons.check_circle : Icons.cancel,
          color: correct ? theme.colorScheme.primary : theme.colorScheme.error,
        ),
        title: Text(
          'Q${index + 1}. ${question.prompt}',
          style: theme.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w700),
        ),
        subtitle: Text(
          correct ? 'Correct' : 'Tap to review',
          style: theme.textTheme.bodySmall?.copyWith(
            color: theme.colorScheme.onSurfaceVariant,
          ),
        ),
        childrenPadding: const EdgeInsets.fromLTRB(16, 0, 16, 14),
        expandedCrossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          Text(
            'Your answer: ${chosen == null ? 'Not answered' : question.options[chosen]}',
            style: theme.textTheme.bodyMedium,
          ),
          const SizedBox(height: 4),
          Text(
            'Correct answer: ${question.correctAnswer}',
            style: theme.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w700),
          ),
          const SizedBox(height: 6),
          Text(
            question.explanation,
            style: theme.textTheme.bodySmall?.copyWith(
              height: 1.4,
              color: theme.colorScheme.onSurfaceVariant,
            ),
          ),
        ],
      ),
    );
  }
}
