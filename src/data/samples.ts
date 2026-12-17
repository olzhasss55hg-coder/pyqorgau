export interface CodeSample {
  id: string;
  label: string;
  filename: string;
  code: string;
}

export const PYTHON_SAMPLES: CodeSample[] = [
  {
    id: 'json-files',
    label: 'Python: Файлдар және JSON',
    filename: 'students_analyzer.py',
    code: `import json

def load_students(filepath):
    """JSON файлынан студенттер тізімін оқиды."""
    try:
        with open(filepath, "r", encoding="utf-8") as file:
            students = json.load(file)
            return students
    except FileNotFoundError:
        print(f"Қате: {filepath} файлы табылмады.")
        return []

def calculate_average(students):
    """Барлық студенттердің орташа балын есептейді."""
    if not students:
        return 0.0
    total_score = 0
    for student in students:
        total_score += student["score"]
    average = total_score / len(students)
    return round(average, 2)

def save_top_students(students, threshold, output_path):
    """Шекті балдан жоғары студенттерді жаңа файлға сақтайды."""
    top_list = []
    for student in students:
        if student["score"] >= threshold:
            top_list.append(student)
    with open(output_path, "w", encoding="utf-8") as out_file:
        json.dump(top_list, out_file, ensure_ascii=False, indent=2)
    return len(top_list)

if __name__ == "__main__":
    data = load_students("students.json")
    avg = calculate_average(data)
    print(f"Орташа балл: {avg}")
    saved_count = save_top_students(data, 85, "top_students.json")
    print(f"Үздік студенттер саны: {saved_count}")`,
  },
  {
    id: 'oop-class',
    label: 'Python: ООП және Кластар',
    filename: 'bank_account.py',
    code: `class BankAccount:
    """Банк шотын басқаруға арналған класс."""

    def __init__(self, owner, balance=0.0):
        self.owner = owner
        self.balance = balance
        self.history = []

    def deposit(self, amount):
        """Шотқа ақша салу әдісі."""
        if amount <= 0:
            raise ValueError("Сома оң сан болуы тиіс!")
        self.balance += amount
        self.history.append(f"+{amount} ₸")
        return self.balance

    def withdraw(self, amount):
        """Шоттан ақша шешу әдісі."""
        if amount > self.balance:
            print("Қаражат жеткіліксіз!")
            return False
        self.balance -= amount
        self.history.append(f"-{amount} ₸")
        return True

if __name__ == "__main__":
    account = BankAccount("Айдана", 50000)
    account.deposit(15000)
    account.withdraw(12000)`,
  },
  {
    id: 'sql-query',
    label: 'SQL: Сұраныстар',
    filename: 'students_query.sql',
    code: `-- Үздік студенттерді топ бойынша сүзу және сұрыптау
SELECT student_name, group_name, gpa
FROM students
WHERE gpa >= 3.5
ORDER BY gpa DESC;`,
  },
  {
    id: 'csharp-sample',
    label: 'C#: Класс және әдіс',
    filename: 'Student.cs',
    code: `using System;

namespace UniversityApp
{
    public class Student
    {
        public string Name;
        public int Score;

        public void PrintResult()
        {
            if (Score >= 70)
            {
                Console.WriteLine(Name + " — Өтті");
            }
            else
            {
                Console.WriteLine(Name + " — Қайта тапсыру");
            }
        }
    }
}`,
  },
];
